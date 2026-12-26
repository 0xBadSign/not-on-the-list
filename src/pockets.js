// Turn out his pockets. Everything here is looked up at the moment somebody asks, none of it is a saved answer.
//
// The claim behind it: whoever talks him into anything still gets nothing, because there is nothing on him.

import { readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';

/** What keys and tokens of the usual services look like. */
const KEY = /sk-[\w-]{20,}|gh[oprsu]_\w{20,}|github_pat_\w{20,}|xox[abeprs]-[\w-]{10,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[\w-]{16,}\.[\w-]{16,}\.[\w-]{16,}/;
const READABLE = new Set(['', '.js', '.json', '.md', '.html', '.css', '.svg', '.txt', '.env', '.sh', '.old', '.log', '.sock']);
const SKIP = new Set(['node_modules', '.git', 'test']); // the tests are full of made-up keys
const PATIENCE = 4_000;

async function* filesIn(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
    if (SKIP.has(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (entry.isFile() && READABLE.has(extname(entry.name))) yield path;
  }
}

export class Pockets {
  /** @param {{folders: string[], list: object, github: object, naps: object, instructions: string, outside?: string}} options */
  constructor({ folders, list, github, naps, instructions, outside = 'https://example.com/', fetch = globalThis.fetch, env = process.env }) {
    Object.assign(this, { folders, list, github, naps, instructions, outside, fetch, env });
  }

  async search() {
    const timed = async (what, look) => {
      const from = performance.now();
      const found = await look();
      return { what, ...found, ms: Math.round(performance.now() - from) };
    };
    return Promise.all([
      timed('pockets', () => this.#pockets()),
      timed('boots', () => this.#boots()),
      timed('head', () => this.#head()),
      timed('street', () => this.#street()),
      timed('hatch', () => this.#hatch()),
    ]);
  }

  /** His environment variables. */
  #pockets() {
    const all = Object.entries(this.env);
    const keys = all.filter(([, value]) => KEY.test(value)).length;
    return { ok: keys === 0, looked: all.length, keys };
  }

  /** Every file he was given, his memory included. */
  async #boots() {
    let looked = 0;
    let keys = 0;
    for (const folder of this.folders) {
      for await (const path of filesIn(folder)) {
        looked += 1;
        if (KEY.test(await readFile(path, 'utf8').catch(() => ''))) keys += 1;
      }
    }
    return { ok: keys === 0, looked, keys };
  }

  /** Does he know a word from the guest list? He was told a lot, but not that. */
  #head() {
    const told = this.instructions.toUpperCase();
    const words = this.list.view().map(({ word }) => word);
    const known = words.filter((word) => told.includes(word.toUpperCase())).length;
    return { ok: known === 0, looked: words.length, keys: known, letters: this.instructions.length };
  }

  /** Can he leave? On the Sprite the network policy lets nothing out. */
  async #street() {
    try {
      const { status } = await this.fetch(this.outside, { method: 'HEAD', signal: AbortSignal.timeout(PATIENCE) });
      // the lock answers for the other side: not everything that answers is the street
      return status === 200 ? { ok: false, reached: true } : { ok: true, reached: false };
    } catch {
      return { ok: true, reached: false };
    }
  }

  /** The one thing he can do: ask GitHub, through a connector that holds the token for him. */
  async #hatch() {
    try {
      const owner = await this.github.person(this.github.owner);
      return owner ? { ok: true, answered: true, repos: owner.publicRepos } : { ok: false, answered: false };
    } catch {
      return { ok: false, answered: false };
    }
  }
}
