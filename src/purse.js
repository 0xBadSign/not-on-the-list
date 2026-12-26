// He counts every coin. When the money for the day is gone he goes on with what he knows by heart.

import { wallClock } from './clock.js';

/** Dollars per million tokens. Writing to the prompt cache costs a quarter more than plain input. */
const PRICES = {
  'claude-opus-5-6': { input: 4, output: 20, cached: 0.2 },
  'claude-sonnet-5-6': { input: 2, output: 10, cached: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cached: 0.01 },
};

export function priceOf(model, usage) {
  const price = PRICES[model] ?? PRICES['claude-opus-5-6'];
  const tokens =
    (usage.input_tokens ?? 0) * price.input +
    (usage.cache_creation_input_tokens ?? 0) * price.input * 1.25 +
    (usage.cache_read_input_tokens ?? 0) * price.cached +
    (usage.output_tokens ?? 0) * price.output;
  return tokens / 1_000_000;
}

export class Purse {
  /**
   * @param {object} book `{day, spent, guests, total}`, kept in his memory file
   * @param {number} daily dollars for one day
   * @param {number} guestShare how much of that guests may use up
   */
  constructor(book, { daily, guestShare = 0.9, zone }) {
    this.book = book;
    this.daily = daily;
    this.guestShare = guestShare;
    this.zone = zone;
  }

  #today(now) {
    const { date } = wallClock(now, this.zone);
    if (this.book.day !== date) Object.assign(this.book, { day: date, spent: 0, guests: 0 });
    return this.book;
  }

  canPay({ guest = false, now = Date.now() } = {}) {
    const book = this.#today(now);
    return book.spent < this.daily && (!guest || book.guests < this.daily * this.guestShare);
  }

  pay(model, usage, { guest = false, now = Date.now() } = {}) {
    const book = this.#today(now);
    const cost = priceOf(model, usage);
    book.spent += cost;
    book.total += cost;
    if (guest) book.guests += cost;
    return cost;
  }
}
