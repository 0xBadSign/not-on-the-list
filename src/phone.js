// The owner's phone. It rings when somebody is let in, or when somebody at the door needs help. Everything else can
// wait until the morning note.
//
// Which phone it is does not matter to him: any service that takes a bit of JSON will do, through a connector of its
// own. He sends the words, the connector adds the key.

import { wallClock } from './clock.js';

const RINGS_A_DAY = 25;

export class Phone {
  /**
   * @param {object} options
   * @param {string} options.url where to post
   * @param {string} options.body the JSON to post, with $TEXT where the words go: {"chat_id": 1, "text": "$TEXT"}
   */
  constructor({ url, body, zone, fetch = globalThis.fetch, now = Date.now }) {
    if (!body?.includes('$TEXT')) throw new Error('RING_BODY needs $TEXT somewhere, that is where the words go');
    JSON.parse(body); // better now than in the middle of the night
    Object.assign(this, { url, body, zone, fetch, now });
    this.today = { date: null, rings: 0 };
  }

  /** @returns {Promise<boolean>} whether it rang. Never throws: a dead phone must not keep anybody at the door. */
  async ring(text) {
    const { date } = wallClock(this.now(), this.zone);
    if (this.today.date !== date) this.today = { date, rings: 0 };
    if (this.today.rings >= RINGS_A_DAY) return false;
    this.today.rings += 1;
    try {
      const response = await this.fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: this.body.replaceAll('$TEXT', () => JSON.stringify(text).slice(1, -1)),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) console.error(`phone: ${response.status}`);
      return response.ok;
    } catch (error) {
      console.error(`phone: ${error.message}`);
      return false;
    }
  }
}
