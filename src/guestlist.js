// The guest list. Only the owner writes on it and only this file reads it. He is never told what is on it,
// so there is no way to talk it out of him.

import { randomInt } from 'node:crypto';
import { DAY } from './clock.js';
import { tidy } from './text.js';

const FIRST = 'AMBER BRAVE CEDAR COPPER DUSTY FROSTY GOLDEN HAZEL IVORY JOLLY LAZY LUCKY MAPLE MERRY MIDNIGHT MOSSY NUTTY PEPPER PLAID QUIET RUSTY SALTY SILVER SLEEPY SNUG SPICY SUGAR VELVET WINTRY WOOLLY'.split(' ');
const SECOND = 'ACORN BADGER BISCUIT BUTTON CANDLE CHIMNEY COMET CRICKET DUMPLING FIDDLE GOOSE KETTLE LANTERN LLAMA MITTEN MUFFIN OTTER PICKLE PINECONE PUDDING RADISH SLEIGH SLIPPER SPARROW TEAPOT THIMBLE TURNIP WAFFLE WALRUS WHISTLE'.split(' ');

const plain = (text) => ` ${String(text).toUpperCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

export const newWord = () => `${FIRST[randomInt(FIRST.length)]} ${SECOND[randomInt(SECOND.length)]} ${randomInt(10, 100)}`;

export class GuestList {
  constructor(store, { now = Date.now } = {}) {
    Object.assign(this, { store, now });
  }

  get #open() {
    return this.store.book.list.filter(({ until }) => new Date(until) > this.now());
  }

  view() {
    return this.#open;
  }

  /** @param {{name: string, github?: string, word?: string, days: number}} guest */
  add({ name, github = null, word = null, days = 7 }) {
    const own = word && plain(word).trim();
    const entry = {
      id: randomInt(2 ** 40).toString(36),
      name: tidy(name, 60),
      github: github?.toLowerCase() ?? null,
      word: own && own.length >= 6 ? own : newWord(),
      until: new Date(this.now() + Math.min(Math.max(days, 1), 60) * DAY).toISOString(),
      came: 0,
    };
    this.store.book.list.push(entry);
    this.store.save();
    return entry;
  }

  strike(id) {
    const before = this.store.book.list.length;
    this.store.book.list = this.store.book.list.filter((entry) => entry.id !== id);
    this.store.save();
    return this.store.book.list.length < before;
  }

  /** Is this person expected? By a proven GitHub name, or by saying the word. */
  match({ text = '', login = null }) {
    const said = plain(text);
    const entry = this.#open.find(({ github, word }) => (github && login && github === login.toLowerCase()) || said.includes(` ${plain(word).trim()} `));
    if (entry) entry.came += 1;
    return entry ?? null;
  }
}
