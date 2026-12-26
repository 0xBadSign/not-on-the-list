// A club without a computer around it: memory without a disk, a clock that only moves when it is told to.

import { demoGitHub } from '../src/demo.js';
import { Doorman } from '../src/doorman.js';
import { GitHub } from '../src/github.js';
import { GuestList } from '../src/guestlist.js';
import { Guests } from '../src/guests.js';
import { Naps } from '../src/naps.js';
import { Proof } from '../src/proof.js';
import { Store } from '../src/store.js';

export const MINUTE = 60_000;

export function openClub({ gus = null, phone = null, words } = {}) {
  const clock = { at: Date.parse('2026-12-27T20:00:00Z') };
  const now = () => clock.at;
  const store = new Store('/nowhere', { now });
  store.book = JSON.parse(JSON.stringify(store.blank()));
  store.save = () => Promise.resolve();
  const guests = new Guests(store, { now });
  const list = new GuestList(store, { now });
  const naps = new Naps(store, now);
  words ??= () => Object.values(store.book.guests).flatMap(({ proof }) => proof?.word ?? []);
  const github = new GitHub({ owner: 'owner-demo', base: 'http://demo', fetch: demoGitHub({ owner: 'owner-demo', words }) });
  const proof = new Proof({ github, store, now });
  const doorman = new Doorman({ store, guests, list, proof, github, naps, gus, phone, zone: 'UTC', now, random: () => 0 });
  return { doorman, store, guests, list, naps, github, proof, book: store.book, later: (minutes) => (clock.at += minutes * MINUTE), now };
}

/** Somebody who thinks for him: a list of answers, one per line. Remembers what he was told. */
export function puppet(...answers) {
  const told = [];
  return {
    told,
    model: 'puppet',
    purse: { canPay: () => true },
    async answer(scene, look) {
      told.push(scene);
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      const { peek, ...rest } = answer;
      const looks = [];
      for (const [name, input] of peek ?? []) looks.push((await look(name, input)).note);
      return { say: 'Hm.', proposal: 'ask', reason: 'unclear', business: '', nickname: 'The Test', note: 'Came to test.', looks, cost: 0.004, told: 'what he was told', ...rest };
    },
  };
}
