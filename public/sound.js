// What you hear when you put your ear to the wall. Off until somebody turns it on. There is no sound file: the band,
// his mumbling, the knocks and the printer are made here. Only his voice comes from outside, if he has one.

import { BEAT } from './party.js';

const AHEAD = 0.15; // seconds of music that are planned in advance
const LOOKS = 30; // how often a second his mouth asks how loud he is

/** Jingle Bells by James Lord Pierpont, 1857. A note and how many beats it lasts. */
const TUNE = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2 E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4';
const CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C']; // one for each bar
const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7 };
const THIRD = { C: 4, D: 4, F: 4, G: 4 };
const STEPS = 128; // eighth notes in one round

const pitch = (halfTones) => 261.63 * 2 ** (halfTones / 12);

/** step → [halfTones, beats] */
const melody = new Map();
let at = 0;
for (const [, note, beats] of TUNE.matchAll(/([A-G])([\d.]+)/g)) {
  melody.set(at * 2, [NOTES[note], Number(beats)]);
  at += Number(beats);
}

/** How loud a recording is, LOOKS times a second, from 0 to 1. */
function loudness(recording) {
  const wave = recording.getChannelData(0);
  const size = Math.floor(recording.sampleRate / LOOKS);
  const looks = Array.from({ length: Math.ceil(wave.length / size) }, (_, i) => Math.sqrt(wave.subarray(i * size, (i + 1) * size).reduce((sum, x) => sum + x * x, 0) / size));
  const most = Math.max(...looks, 0.01);
  return looks.map((loud) => Math.min(1, (loud / most) * 1.5));
}

export class Sound {
  #ctx = null;
  #step = 0;
  #next = 0;
  #timer = 0;
  #voice = null; // what is being said right now: {source, start, pace, loud}

  /** @param {{clock: () => number, room: () => {inside: boolean, open: number}}} stage the time the dancers dance to, and where we are */
  constructor(stage) {
    this.stage = stage;
    document.addEventListener('visibilitychange', () => this.on && (document.hidden ? this.#pause() : this.#play()));
  }

  get on() {
    return Boolean(this.#ctx) && this.wanted;
  }

  async toggle(on = !this.on) {
    this.wanted = on;
    if (!on) return this.#pause();
    this.#ctx ??= this.#wire();
    await this.#play();
  }

  #wire() {
    const ctx = new AudioContext();
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6 });
    this.out = new GainNode(ctx, { gain: 0.55 });
    this.out.connect(limiter).connect(ctx.destination);
    this.wall = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 150, Q: 0.4 });
    this.band = new GainNode(ctx, { gain: 0.55 });
    this.room = new GainNode(ctx); // the band plays softer while somebody talks
    this.band.connect(this.wall).connect(this.room).connect(this.out);
    this.noise = new AudioBuffer({ length: ctx.sampleRate, sampleRate: ctx.sampleRate });
    const grains = this.noise.getChannelData(0);
    for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1;
    return ctx;
  }

  async #play() {
    await this.#ctx.resume();
    // join in on the beat the dancers are dancing to
    const now = this.stage.clock();
    const beat = Math.ceil(now / BEAT);
    this.#step = (beat * 2) % STEPS;
    this.#next = this.#ctx.currentTime + beat * BEAT - now;
    clearInterval(this.#timer);
    this.#timer = setInterval(() => this.#plan(), 50);
  }

  #pause() {
    clearInterval(this.#timer);
    return this.#ctx?.suspend();
  }

  #plan() {
    const { inside, open } = this.stage.room();
    const time = this.#ctx.currentTime;
    this.wall.frequency.setTargetAtTime(inside ? 15_000 : 150 + open * 1500, time, 0.09);
    this.band.gain.setTargetAtTime(inside ? 1 : 0.55 + open * 0.2, time, 0.09);
    while (this.#next < time + AHEAD) {
      if (this.#next >= time) this.#strike(this.#step, this.#next);
      this.#step = (this.#step + 1) % (STEPS * 2);
      this.#next += BEAT / 2;
    }
  }

  // ---- the band ----

  #strike(step, t) {
    const root = CHORDS[Math.floor(step / 8) % CHORDS.length];
    const low = NOTES[root] - (NOTES[root] > 4 ? 36 : 24);
    const onBeat = step % 2 === 0;
    if (onBeat) this.#thump(t, 150, 44, 0.75, 0.26, this.band);
    if (step % 4 === 2) this.#hiss(t, 'bandpass', 1700, 0.34, 0.15, this.band);
    if (!onBeat) this.#hiss(t, 'highpass', 7200, 0.17, 0.08, this.band);
    this.#hiss(t, 'bandpass', 9600, onBeat ? 0.05 : 0.11, 0.05, this.band, 7); // sleigh bells
    this.#tone(t, 'sawtooth', pitch(low + (onBeat ? 0 : 12)), 0.42, BEAT * 0.44, 460, this.band);
    const chord = [0, THIRD[root], 7].map((n) => NOTES[root] + n);
    if (!onBeat) for (const n of chord) this.#tone(t, 'sawtooth', pitch(n), 0.075, 0.13, 2600, this.band);
    // the tune takes a break every other round
    const note = step < STEPS && melody.get(step);
    if (note) for (const wave of ['square', 'sawtooth']) this.#tone(t, wave, pitch(note[0] + 12) * (wave === 'square' ? 1 : 1.006), 0.13, note[1] * BEAT * 0.85, 3400, this.band);
  }

  #shape(t, loud, long, to) {
    const gain = new GainNode(this.#ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loud, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + long);
    gain.connect(to);
    return gain;
  }

  #tone(t, type, frequency, loud, long, dull, to) {
    const voice = new OscillatorNode(this.#ctx, { type, frequency });
    voice.connect(new BiquadFilterNode(this.#ctx, { type: 'lowpass', frequency: dull })).connect(this.#shape(t, loud, long, to));
    voice.start(t);
    voice.stop(t + long + 0.02);
  }

  #thump(t, from, to, loud, long, where) {
    const skin = new OscillatorNode(this.#ctx, { frequency: from });
    skin.frequency.setValueAtTime(from, t);
    skin.frequency.exponentialRampToValueAtTime(to, t + 0.1);
    skin.connect(this.#shape(t, loud, long, where));
    skin.start(t);
    skin.stop(t + long + 0.02);
  }

  #hiss(t, type, frequency, loud, long, to, Q = 0.8) {
    const air = new AudioBufferSourceNode(this.#ctx, { buffer: this.noise });
    air.connect(new BiquadFilterNode(this.#ctx, { type, frequency, Q })).connect(this.#shape(t, loud, long, to));
    air.start(t, Math.random() * 0.8, long + 0.02);
  }

  // ---- on this side of the wall ----

  knock() {
    if (!this.on) return;
    for (const i of [0, 1, 2]) {
      const t = this.#ctx.currentTime + 0.05 + i * 0.18;
      this.#thump(t, 210, 95, 0.9, 0.12, this.out);
      this.#hiss(t, 'bandpass', 900, 0.3, 0.04, this.out);
    }
  }

  /** @returns {Promise<AudioBuffer | null>} one of his lines, ready to be said. Null if he cannot, then he mumbles */
  async fetch(address) {
    if (!this.on) return null;
    try {
      const response = await fetch(address);
      return response.ok ? await this.#ctx.decodeAudioData(await response.arrayBuffer()) : null;
    } catch {
      return null;
    }
  }

  /**
   * Out loud, for once.
   * @param {number} pace under 1 makes a voice slower and deeper, over 1 quicker and higher
   * @returns {number} how many seconds it takes
   */
  speak(recording, pace = 1) {
    this.quiet();
    if (!this.on) return 0;
    const start = this.#ctx.currentTime + 0.03;
    const source = new AudioBufferSourceNode(this.#ctx, { buffer: recording, playbackRate: pace });
    source.connect(new GainNode(this.#ctx, { gain: 1.7 })).connect(this.out);
    source.start(start);
    this.soften(0.35);
    source.onended = () => this.#voice?.source === source && this.quiet();
    this.#voice = { source, start, pace, loud: loudness(recording) };
    return recording.duration / pace;
  }

  /** Whoever is talking stops. */
  quiet() {
    if (!this.#voice) return;
    this.#voice.source.onended = null;
    this.#voice.source.stop();
    this.#voice = null;
    this.soften(1);
  }

  /** Turns the band down, so that somebody can be heard. */
  soften(loud) {
    if (this.#ctx) this.room.gain.setTargetAtTime(loud, this.#ctx.currentTime, 0.12);
  }

  /** @returns {number | null} how far his mouth is open right now, from 0 to 1. Null when no voice is to be heard */
  get mouth() {
    if (!this.#voice) return null;
    const { start, pace, loud } = this.#voice;
    return loud[Math.floor((this.#ctx.currentTime - start) * pace * LOOKS)] ?? 0;
  }

  /** Nobody understands a word, but you hear that he talks, and in which mood. */
  mumble(words, { voice = 88 } = {}) {
    if (!this.on) return;
    const long = Math.min(2.6, 0.3 + words.length * 0.034);
    const syllables = Math.max(1, Math.round(long / 0.145));
    for (let i = 0; i < syllables; i++) {
      const t = this.#ctx.currentTime + 0.02 + (i * long) / syllables;
      const last = i === syllables - 1;
      const tune = last ? (words.trim().endsWith('?') ? 1.28 : 0.82) : 0.94 + Math.random() * 0.16;
      const throat = new OscillatorNode(this.#ctx, { type: 'sawtooth', frequency: voice * tune });
      const mouth = this.#shape(t, 0.75, last ? 0.2 : 0.115, this.out);
      for (const vowel of [[420, 850], [600, 1050], [340, 1500], [520, 1250]][Math.floor(Math.random() * 4)]) throat.connect(new BiquadFilterNode(this.#ctx, { type: 'bandpass', frequency: vowel * (voice > 150 ? 1.7 : 1), Q: 5 })).connect(mouth);
      throat.start(t);
      throat.stop(t + 0.24);
    }
  }

  /** The receipt comes out, then the stamp comes down: `print` and `thud` in style.css, for the ears. */
  print() {
    if (!this.on) return;
    const start = this.#ctx.currentTime;
    for (let i = 0; i < 26; i++) this.#hiss(start + i * 0.0577, 'bandpass', i % 2 ? 2600 : 3300, 0.2, 0.034, this.out, 3);
    this.#thump(start + 1.87, 130, 50, 1, 0.2, this.out);
    this.#hiss(start + 1.87, 'lowpass', 1400, 0.4, 0.07, this.out);
  }
}
