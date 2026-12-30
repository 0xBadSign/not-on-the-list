// The understudy: the same doorman, but the computer behind him is the visitor's own browser. He has no Claude, no
// owner to pass anything on to, and no Sprite. What he has is the same rule book, the same memory for faces and the
// lines he knows by heart. scripts/understudy.sh puts this file where public/door.js would be.

import { CALL_SOMEBODY, soundsLikeDanger } from './brain/heart.js';
import { signFor } from './neon.js';
import { Doorman } from './src/doorman.js';
import { GitHub, GitHubError } from './src/github.js';
import { GuestList } from './src/guestlist.js';
import { Guests } from './src/guests.js';
import { Naps } from './src/naps.js';
import { Proof } from './src/proof.js';

const { owner, original, built } = { owner: '0xBadSign', original: 'https://not-on-the-list-calde.sprites.app', built: '2026-12-30T19:47:07Z' };
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const DRAWER = 'gus';

export class NoAnswer extends Error {}

/** His memory: one drawer in this browser. Without one he forgets everything when the page is closed. */
class Drawer {
  constructor() {
    this.book = { opened: built, guests: {}, tally: {}, ever: { knocked: 0, in: 0, message: 0, out: 0 }, served: 0, log: [], inbox: [], list: [], scarves: 0, naps: [], purse: { day: '', spent: 0, total: 0 }, face: null, seen: built };
    try {
      Object.assign(this.book, JSON.parse(localStorage.getItem(DRAWER)));
    } catch {
      // private window, or nothing in it yet
    }
  }

  async save() {
    for (const [key, most] of [['log', 50], ['inbox', 0], ['naps', 50]]) this.book[key].splice(0, Math.max(0, this.book[key].length - most));
    try {
      localStorage.setItem(DRAWER, JSON.stringify(this.book));
    } catch {
      // then not
    }
  }
}

const store = new Drawer();
const { book } = store;
const naps = new Naps(store);
naps.last = new Date(book.seen).getTime(); // nobody looked at him since, so he slept
naps.tick();
setInterval(() => {
  naps.tick();
  book.seen = new Date().toISOString();
  store.save();
}, 5000);

const github = new GitHub({ owner, base: 'https://api.github.com', fetch: (...request) => fetch(...request) });
const list = new GuestList(store);
if (!list.view().length) list.add({ name: 'the audience', word: 'HOT COCOA', days: 60 });
const doorman = new Doorman({ store, guests: new Guests(store), list, github, naps, zone: ZONE, proof: new Proof({ github, store }) });

/** GitHub lets everybody ask a few times an hour, then it wants to be left alone. */
async function asking(what) {
  try {
    return await what();
  } catch (error) {
    if (error instanceof GitHubError || error.name === 'TimeoutError' || error instanceof TypeError) throw new NoAnswer('GitHub does not answer me right now.');
    throw error;
  }
}

export const door = {
  look: async () => ({ ...doorman.view(book.face), sign: signFor(owner), owner, understudy: original }),
  instructions: async () => ({ text: 'Nobody told him anything. He learned his lines by listening at the door.' }),
  async knock() {
    const { face, ...answer } = doorman.knock(book.face);
    book.face = face;
    store.save();
    return answer;
  },
  say: (text) => doorman.say(book.face, text),
  gift: async (what) => doorman.gift(book.face, what),
  prove: (login) => asking(() => doorman.prove(book.face, login)),
  proved: () => asking(() => doorman.proved(book.face)),
  leave: async ({ text = '' }) =>
    soundsLikeDanger(text)
      ? { him: CALL_SOMEBODY, help: true, left: true }
      : { him: 'Lovely letter. But that is the understudy out there, and this table is painted on. It never left your browser.', left: true },
  async forget() {
    const answer = doorman.forget(book.face);
    book.face = null;
    store.save();
    return answer;
  },
  search: async () => ({ found: [] }),
};
