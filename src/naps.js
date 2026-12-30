// The Sprite is suspended whenever nobody needs it. The program cannot feel that, but it can look at the clock:
// if the last tick was a moment ago and an hour has gone by, he was asleep. Nobody has to make the number up.

const TICK = 5_000;
const NAP = 40_000; // the Sprite waits half a minute before it goes to sleep, so shorter gaps are only hiccups

export class Naps {
  #timer;

  constructor(store, now = Date.now) {
    Object.assign(this, { store, now, last: now(), awakeSince: now() });
  }

  /** Call this first thing on every request: it may be the one that woke him. */
  tick() {
    const now = this.now();
    if (now - this.last >= NAP) {
      this.store.book.naps.push({ from: new Date(this.last).toISOString(), to: new Date(now).toISOString() });
      this.awakeSince = now;
      this.store.save();
    }
    this.last = now;
  }

  start() {
    this.#timer = setInterval(() => this.tick(), TICK);
    this.#timer.unref();
    return this;
  }

  /** The nap this knock has ended, in milliseconds, or 0 when he was already up. Only the first one gets to hear about it. */
  claim(within = 600_000) {
    const nap = this.store.book.naps.at(-1);
    if (!nap || nap.claimed || this.now() - new Date(nap.to) >= within) return 0;
    nap.claimed = true;
    return new Date(nap.to) - new Date(nap.from);
  }

  /** How much of the last day (or of his whole life, if that is shorter) he slept through. */
  view() {
    this.tick();
    const { naps, opened } = this.store.book;
    const since = Math.max(this.now() - 86_400_000, new Date(opened).getTime());
    const asleep = naps.reduce((sum, { from, to }) => sum + Math.max(0, new Date(to) - Math.max(new Date(from), since)), 0);
    return { awakeSince: new Date(this.awakeSince).toISOString(), last: naps.length ? { from: naps.at(-1).from, to: naps.at(-1).to } : null, share: asleep / Math.max(1, this.now() - since), count: naps.length };
  }
}
