// Faces. He recognises a visitor by a random number in a cookie, by nothing else: no address, no fingerprint.
// A face he has not seen for a month melts out of his memory, and everybody can ask to be forgotten at once.

import { DAY } from './clock.js';
import { hex } from './dice.js';

const REMEMBERS = 30 * DAY;
const MOST = 3000;
const SILENCE = 10 * 60_000; // after that long without a word a knock is over

export const isFace = (id) => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);

export class Guests {
  constructor(store, { now = Date.now } = {}) {
    Object.assign(this, { store, now });
  }

  get #faces() {
    return this.store.book.guests;
  }

  find(id) {
    const guest = isFace(id) && Object.hasOwn(this.#faces, id) ? this.#faces[id] : null;
    return guest && this.now() - new Date(guest.seen) < REMEMBERS ? guest : null;
  }

  /** @returns {[string, object]} the cookie and what he knows about this face */
  meet(id) {
    this.clearTheStep();
    const known = this.find(id);
    if (known) return [id, known];
    this.#sweep();
    const face = hex(16);
    const at = new Date(this.now()).toISOString();
    this.#faces[face] = { since: at, seen: at, knocks: 0, nickname: null, note: null, last: null, github: null, proof: null, knock: null };
    return [face, this.#faces[face]];
  }

  #sweep() {
    const ids = Object.keys(this.#faces);
    for (const id of ids) if (this.now() - new Date(this.#faces[id].seen) >= REMEMBERS) delete this.#faces[id];
    if (ids.length < MOST) return;
    const oldest = Object.entries(this.#faces).sort(([, a], [, b]) => a.seen.localeCompare(b.seen));
    for (const [id] of oldest.slice(0, ids.length - MOST + 1)) delete this.#faces[id];
  }

  /** The conversation that is going on right now, if there is one. */
  openKnock(guest) {
    const { knock } = guest;
    if (!knock || knock.ruling) return null;
    return this.now() - new Date(knock.at) < SILENCE ? knock : null;
  }

  /** Who walked away in the middle of a talk takes their words with them. */
  clearTheStep() {
    for (const guest of Object.values(this.#faces)) if (guest.knock && !guest.knock.ruling && !this.openKnock(guest)) guest.knock = null;
  }

  forget(id) {
    if (!isFace(id)) return false;
    const known = Object.hasOwn(this.#faces, id);
    delete this.#faces[id];
    // messages stay with the owner, that is what they were left for, but nobody can tell any more whose they were
    for (const message of this.store.book.inbox) if (message.face === id) message.face = null;
    return known;
  }
}
