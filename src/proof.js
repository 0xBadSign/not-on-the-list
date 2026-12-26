// How somebody proves which GitHub account is theirs, without a password and without signing in anywhere:
// they put a word in their public profile, and he goes and looks.

import { randomInt } from 'node:crypto';
import { isLogin } from './github.js';

const WORDS = ['CARROT', 'ICICLE', 'MITTEN', 'COCOA', 'PINECONE', 'SLEIGH', 'LANTERN', 'GINGERBREAD', 'SNOWBALL', 'TINSEL'];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // without the ones people mix up
const FRESH = 60 * 60_000;

const newWord = () => `${WORDS[randomInt(WORDS.length)]}-${Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;

export class Proof {
  constructor({ github, store, now = Date.now }) {
    Object.assign(this, { github, store, now });
  }

  /** Step one: he makes up a word for this face and this account. */
  async start(guest, login) {
    const person = isLogin(login) ? await this.github.person(login) : null;
    if (!person || person.kind !== 'person') return { result: 'nobody' };
    const same = guest.proof?.login === person.login && this.now() < new Date(guest.proof.until);
    if (!same) guest.proof = { login: person.login, word: newWord(), until: new Date(this.now() + FRESH).toISOString() };
    this.store.save();
    return { result: 'give', word: guest.proof.word, login: person.login };
  }

  /** Step two: is the word there? The code compares, he only hears the answer. */
  async check(guest) {
    const { proof } = guest;
    if (!proof || this.now() >= new Date(proof.until)) {
      guest.proof = null;
      return { result: 'late' };
    }
    const person = await this.github.person(proof.login);
    if (!person) return { result: 'nobody' };
    if (!person.bio.toUpperCase().includes(proof.word)) return { result: 'no', login: proof.login };
    guest.github = { login: person.login, since: person.since, at: new Date(this.now()).toISOString() };
    guest.proof = null;
    this.store.save();
    return { result: 'yes', login: person.login };
  }
}
