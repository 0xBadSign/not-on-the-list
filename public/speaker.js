// Says out loud what was recorded for him. It comes in pieces, one for every breath he takes, and he starts with the
// first while the others are still on their way.

const LOOKS = 30; // how often a second his mouth asks how loud he is
const LATE = 3000; // ms. Words that take longer than this are left out
const PAUSE = 0.36; // seconds between two sentences. Whatever silence the recordings bring along is cut off

/** So much snow makes a voice slow and deep. A penguin is the other way round. */
export const PACE = { gus: 0.92, dj: 1.16 };

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** From when on and for how long he talks in a recording, in seconds, and how loud, LOOKS times a second, from 0 to 1. */
function talkIn(recording) {
  const wave = recording.getChannelData(0);
  const size = Math.floor(recording.sampleRate / LOOKS);
  const looks = Array.from({ length: Math.ceil(wave.length / size) }, (_, i) => Math.sqrt(wave.subarray(i * size, (i + 1) * size).reduce((sum, x) => sum + x * x, 0) / size));
  const most = Math.max(...looks, 0.01);
  const talks = (loud) => loud > most * 0.05;
  const first = Math.max(0, looks.findIndex(talks) - 1);
  const last = Math.min(looks.length, looks.findLastIndex(talks) + 2);
  return { from: first / LOOKS, long: (last - first) / LOOKS, loud: looks.slice(first, last).map((loud) => Math.min(1, (loud / most) * 1.5)) };
}

export class Speaker {
  #speech = null; // what is being said right now: { pace, said: [{ source, start, loud }] }

  /** @param {AudioContext} ctx @param {AudioNode} out where his voice goes */
  constructor(ctx, out) {
    Object.assign(this, { ctx, out });
  }

  /**
   * @param {string[]} tickets from the server, one for every breath
   * @param {'gus' | 'dj'} who
   * @returns {Promise<AudioBuffer | null>[]} null for what cannot be said
   */
  fetch(tickets, who) {
    return tickets.map(async (ticket) => {
      try {
        const response = await fetch(`/api/voice?line=${ticket}&who=${who}`);
        return response.ok ? await this.ctx.decodeAudioData(await response.arrayBuffer()) : null;
      } catch {
        return null;
      }
    });
  }

  /**
   * @param {(AudioBuffer | null | Promise<AudioBuffer | null>)[]} pieces
   * @param {number} pace under 1 makes a voice slower and deeper, over 1 quicker and higher
   * @returns {Promise<boolean>} when he has finished. False when somebody interrupted him
   */
  async say(pieces, pace = 1) {
    this.quiet();
    const speech = (this.#speech = { pace, said: [] });
    let end = 0;
    const left = () => Math.max(0, end - this.ctx.currentTime) * 1000;
    for (const piece of pieces) {
      const recording = await Promise.race([piece, wait(left() + LATE)]);
      if (this.#speech !== speech) return false;
      if (!recording) continue;
      const { from, long, loud } = talkIn(recording);
      const start = Math.max(speech.said.length ? end + PAUSE : 0, this.ctx.currentTime + 0.03);
      const source = new AudioBufferSourceNode(this.ctx, { buffer: recording, playbackRate: pace });
      source.connect(this.out);
      source.start(start, from, long);
      speech.said.push({ source, start, loud });
      end = start + long / pace;
    }
    await wait(left());
    if (this.#speech !== speech) return false;
    this.#speech = null;
    return true;
  }

  /** Whoever is talking stops. */
  quiet() {
    for (const { source } of this.#speech?.said ?? []) source.stop();
    this.#speech = null;
  }

  /** @returns {number | null} how far his mouth is open right now, from 0 to 1. Null when nothing is being said */
  get mouth() {
    if (!this.#speech) return null;
    const { pace, said } = this.#speech;
    const time = this.ctx.currentTime;
    const now = said.findLast(({ start }) => start <= time);
    return now?.loud[Math.floor((time - now.start) * pace * LOOKS)] ?? 0;
  }
}
