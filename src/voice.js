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
const FIRST = 24; // letters. A longer sentence at the beginning is cut at a comma, or everybody has to wait for him
const LETTERS_A_DAY = 60_000; // two or three dollars
const SECONDS_A_DAY = 7200; // half a dollar
const PATIENCE = 12_000;
const AT_ONCE = 6; // sentences. The connectors carry only so much at a time, and Claude has to get through as well

const ENGLISH = /\b(the|you|your|that|this|what|with|have|are|and|of|for|not|there|they|to|my|it|he|on)\b/gi;
const NOT_ENGLISH = /\b(el|los|que|una|por|para|und|der|das|nicht|ich|ist|les|je|vous|est|pas|het|een|niet|che|non|sono|bir|ve|bu|uma)\b/gi;

/** What his ears can tell apart: https://developers.deepgram.com/docs/language-detection */
const KNOWN = new Set('bg ca cs da de el en es et fi fr hi hu id it ja ko lt lv ms nl no pl pt ro ru sk sv th tr uk vi zh'.split(' '));

/**
 * Two short words are not enough to guess a language from: "chocolate pudding" came out as Portuguese. So he listens for
 * English, and for whatever else the visitor's browser says they read.
 * @param {string} [accept] the Accept-Language header
 */
export function languages(accept = '') {
  const read = accept.toLowerCase().split(',').map((one) => one.match(/^\s*([a-z]{2})(?![a-z])/)?.[1]);
  return [...new Set(['en', ...read])].filter((code) => KNOWN.has(code)).slice(0, 5);
}

/** His voice only knows English. In other languages he mumbles, and one can still read him. */
export function canPronounce(text) {
  const count = (what) => text.match(what)?.length ?? 0;
  return count(/[^\x00-\u024f\p{P}\p{S}\s]/gu) === 0 && count(/[\u00c0-\u024f]/g) <= 3 && count(ENGLISH) >= count(NOT_ENGLISH);
}

/**
 * Where he takes a breath. Recording a sentence takes three quarters of the time it takes to say it, and the connector
 * hands it over in one piece. So every sentence is recorded for itself, all of them at once, and he starts to talk while the
 * last ones are still being made. Meanwhile there is time for about twice as much as he has already said. If a sentence
 * is longer than that, he also takes a breath at a comma.
 */
export function breaths(text) {
  const parts = [];
  for (let rest of text.split(/(?<=[.?!…]["”’]?) +/)) {
    while (rest.length > (parts.length ? 2 * parts.join(' ').length : FIRST)) {
      const [, head, tail] = rest.match(/^(.{8,}?[,;:]) +(.{8,})$/) ?? [];
      if (!head) break;
      parts.push(head);
      rest = tail;
    }
    parts.push(rest);
  }
  return parts;
}

export class Voice {
  #lines = new Map(); // ticket → what he said in one breath
  #sounds = new Map(); // ticket and speaker → a promise of an MP3
  #busy = 0;
  #queue = []; // who waits for a free microphone

  /**
   * @param {object} options
   * @param {string} options.url the address of the connector
   * @param {{gus: string, dj: string}} options.speakers which voice belongs to whom. "name:2" is a lively one, "name:-2" a calm one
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

  async #speak(text, speaker) {
    const [model, expressivity] = speaker.split(':');
    if (this.#busy < AT_ONCE) this.#busy++;
    else await new Promise((resolve) => this.#queue.push(resolve));
    try {
      const response = await this.#call(model.startsWith('flux') ? 'v2/speak' : 'v1/speak', { model, ...(expressivity && { expressivity }), encoding: 'mp3', bit_rate: 48_000 }, 'application/json', JSON.stringify({ text }));
      return Buffer.from(await response.arrayBuffer());
    } finally {
      const next = this.#queue.shift();
      if (next) next();
      else this.#busy--;
    }
  }

  /** @returns {Promise<string>} what was said, in writing. Empty when it was only the wind */
  async hear(recording, type, accept) {
    if (this.#today.seconds >= SECONDS_A_DAY) throw new Error('heard enough for one day');
    const spoken = languages(accept);
    const response = await this.#call('v1/listen', { model: 'nova-3', smart_format: true, ...(spoken.length > 1 ? { detect_language: spoken } : { language: 'en' }) }, type, recording);
    const { results, metadata } = await response.json();
    this.#today.seconds += Math.ceil(metadata?.duration ?? 12);
    this.store.save();
    return tidy(results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '', LINE_LENGTH);
  }

  async #call(what, options, type, body) {
    // mip_opt_out: what is said at this door is not for training anybody else's models
    const query = new URLSearchParams(Object.entries({ ...options, mip_opt_out: true }).flatMap(([name, value]) => [value].flat().map((one) => [name, one])));
    const response = await this.fetch(`${this.url}/${what}?${query}`, {
      method: 'POST',
      headers: { 'content-type': type },
      body,
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (!response.ok) throw new Error(`${what}: ${response.status}`);
    return response;
  }
}
