// His voice, and his ears. Both go through one more connector, to Deepgram, so that this key is not on him either.
//
// He only says out loud what he has just said in writing. The page cannot send him words to read: it gets tickets
// for every line of his, and a ticket is good for these words and for nothing else. What he hears is written down, handed
// back to the visitor who said it, and forgotten.

import { createHash } from 'node:crypto';
import { LINE_LENGTH } from '../public/brain/rulebook.js';
import { wallClock } from './clock.js';
import { tidy } from './text.js';

const KEPT = 800; // breaths that can still be heard
const SHORT = 16; // letters. What is shorter is said in one breath with what comes next
const LETTERS_A_DAY = 60_000; // two or three dollars
const SECONDS_A_DAY = 7200; // half a dollar
const PATIENCE = 12_000;

const ENGLISH = /\b(the|you|your|that|this|what|with|have|are|and|of|for|not|there|they|to|my|it|he|on)\b/gi;
const NOT_ENGLISH = /\b(el|los|que|una|por|para|und|der|das|nicht|ich|ist|les|je|vous|est|pas|het|een|niet|che|non|sono|bir|ve|bu|uma)\b/gi;

/** His voice only knows English. In other languages he mumbles, and one can still read him. */
export function canPronounce(text) {
  const count = (what) => text.match(what)?.length ?? 0;
  return count(/[^\x00-\u024f\p{P}\p{S}\s]/gu) === 0 && count(/[\u00c0-\u024f]/g) <= 3 && count(ENGLISH) >= count(NOT_ENGLISH);
}

/**
 * Where he takes a breath. Reading something out takes the service a third of the time it takes to say it, and the
 * connector hands it over in one piece. So every sentence is read for itself, all of them at once, and he starts to talk
 * while the last ones are still being made.
 */
export function breaths(text) {
  const parts = [];
  for (const sentence of text.split(/(?<=[.?!…]["”’]?) +/)) {
    if (parts.length && parts.at(-1).length < SHORT) parts.push(`${parts.pop()} ${sentence}`);
    else parts.push(sentence);
  }
  if (parts.length > 1 && parts.at(-1).length < SHORT) parts.push(parts.splice(-2).join(' '));
  return parts;
}

export class Voice {
  #lines = new Map(); // ticket → what he said in one breath
  #sounds = new Map(); // ticket and speaker → a promise of an MP3

  /**
   * @param {object} options
   * @param {string} options.url the address of the connector
   * @param {{gus: string, dj: string}} options.speakers which voice belongs to whom
   * @param {[string, string][]} options.names names that nobody could read out as they are written
   */
  constructor({ url, speakers, store, zone, names = [], fetch = globalThis.fetch, now = Date.now }) {
    Object.assign(this, { url: url.replace(/\/$/, ''), speakers, store, zone, names, fetch, now });
  }

  /** @returns {string[] | null} the tickets to hear this line, one for every breath */
  tickets(text) {
    if (!text || !canPronounce(text)) return null;
    return breaths(text).map((words) => {
      const ticket = createHash('sha256').update(words).digest('base64url').slice(0, 20);
      this.#remember(this.#lines, ticket, words);
      return ticket;
    });
  }

  #remember(map, key, value) {
    map.delete(key);
    map.set(key, value);
    if (map.size > KEPT) map.delete(map.keys().next().value);
  }

  get #today() {
    const { book } = this.store;
    const { date } = wallClock(this.now(), this.zone);
    if (book.voice.day !== date) book.voice = { day: date, letters: 0, seconds: 0 };
    return book.voice;
  }

  /** @returns {Promise<Buffer | null>} an MP3. Null when he never said that, or has talked enough for one day */
  async say(ticket, who) {
    const text = this.#lines.get(ticket);
    const model = Object.hasOwn(this.speakers, who) && this.speakers[who];
    if (!text || !model) return null;
    const key = `${ticket} ${who}`;
    if (!this.#sounds.has(key)) {
      const words = this.names.reduce((line, [written, spoken]) => line.replaceAll(written, spoken), text);
      if (this.#today.letters + words.length > LETTERS_A_DAY) return null;
      this.#today.letters += words.length;
      this.store.save();
      this.#remember(this.#sounds, key, this.#speak(words, model));
      this.#sounds.get(key).catch(() => this.#sounds.delete(key)); // the next one who asks may have more luck
    }
    return this.#sounds.get(key);
  }

  async #speak(text, model) {
    const response = await this.#call(model.startsWith('flux') ? 'v2/speak' : 'v1/speak', { model, encoding: 'mp3', bit_rate: 48_000 }, 'application/json', JSON.stringify({ text }));
    return Buffer.from(await response.arrayBuffer());
  }

  /** @returns {Promise<string>} what was said, in writing. Empty when it was only the wind */
  async hear(recording, type) {
    if (this.#today.seconds >= SECONDS_A_DAY) throw new Error('heard enough for one day');
    const response = await this.#call('v1/listen', { model: 'nova-3', smart_format: true, detect_language: true }, type, recording);
    const { results, metadata } = await response.json();
    this.#today.seconds += Math.ceil(metadata?.duration ?? 12);
    this.store.save();
    return tidy(results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '', LINE_LENGTH);
  }

  async #call(what, options, type, body) {
    // mip_opt_out: what is said at this door is not for training anybody else's models
    const response = await this.fetch(`${this.url}/${what}?${new URLSearchParams({ ...options, mip_opt_out: true })}`, {
      method: 'POST',
      headers: { 'content-type': type },
      body,
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (!response.ok) throw new Error(`${what}: ${response.status}`);
    return response;
  }
}
