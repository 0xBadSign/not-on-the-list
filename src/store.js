// His memory is one file on the Sprite's own disk. It survives every nap.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const KEEP = { log: 200, inbox: 500, naps: 200, reports: 30, list: 200 };

const empty = (now) => ({
  version: 1,
  opened: new Date(now).toISOString(),
  guests: {}, // cookie → what he remembers about that face, see guests.js
  tally: {}, // date → {knocked, in, message, out}
  ever: { knocked: 0, in: 0, message: 0, out: 0 },
  served: 0, // number of the last receipt
  log: [], // the last rulings, without anything a visitor typed
  inbox: [], // what reaches the owner
  list: [], // who is expected
  reports: [], // one per morning
  saved: null, // when the whole Sprite was saved, and how many copies there are
  scarves: 0,
  naps: [],
  purse: { day: '', spent: 0, guests: 0, total: 0 },
  voice: { day: '', letters: 0, seconds: 0 }, // how much he has said and heard out loud today
  staff: null, // a fingerprint of the staff key, never the key
});

export class Store {
  #queue = Promise.resolve();
  #dirty = null;

  constructor(path, { now = Date.now } = {}) {
    Object.assign(this, { path, now, book: null });
  }

  /** Memory on the first day. */
  blank() {
    return empty(this.now());
  }

  async open() {
    for (const file of [this.path, `${this.path}.old`]) {
      try {
        const book = JSON.parse(await readFile(file, 'utf8'));
        if (book.version === 1) return (this.book = { ...empty(this.now()), ...book });
      } catch (error) {
        if (error.code !== 'ENOENT') console.error(`Could not read ${file}: ${error.message}`);
      }
    }
    return (this.book = empty(this.now()));
  }

  /** A new book: nobody ever knocked. Who is expected stays, and so do the key to the back room and what was spent. */
  async startOver() {
    const { list, staff, purse, voice, saved } = this.book;
    for (const key of Object.keys(this.book)) delete this.book[key];
    Object.assign(this.book, this.blank(), { list, staff, purse, voice, saved });
    await this.save();
    await this.save(); // the second one overwrites the copy of the old book
  }

  /** Many small changes in a row become one write. The previous file stays as `.old`, in case the power goes. */
  save() {
    this.#dirty ??= new Promise((resolve) => setImmediate(resolve)).then(() => {
      this.#dirty = null;
      for (const [key, limit] of Object.entries(KEEP)) if (this.book[key].length > limit) this.book[key] = this.book[key].slice(-limit);
      const text = JSON.stringify(this.book);
      this.#queue = this.#queue
        .catch(() => {})
        .then(async () => {
          await mkdir(dirname(this.path), { recursive: true });
          await writeFile(`${this.path}.new`, text, { mode: 0o600 });
          await rename(this.path, `${this.path}.old`).catch(() => {});
          await rename(`${this.path}.new`, this.path);
        });
      return this.#queue;
    });
    return this.#dirty;
  }
}
