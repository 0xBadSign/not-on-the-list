// The street in front of the club, and the room behind the door. Knows what is going on, moves things there and asks
// drawings.js and party.js to draw them.

import { DOOR, GROUND, GUS, SIGN, footprints, neonSign, night, pencil, street } from './drawings.js';
import { PLACE, party, room } from './party.js';

const HEIGHT = 400; // the street is this many units high, whatever the screen
const AT_THE_DOOR = 258;
const WALK = 0.17; // units per millisecond

const smooth = (v) => v * v * (3 - 2 * v);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class Scene {
  #tweens = new Map();
  #still = matchMedia('(prefers-reduced-motion: reduce)');
  #started = performance.now();
  #view = null;
  #backdrop = null;
  #sign = null;
  #welcome = null;
  #frame = 0;
  #seen = true;

  /** `stage` holds the canvas, `floor` marks how much of it is street. The rest above is sky. */
  constructor({ canvas, stage, floor }) {
    Object.assign(this, { canvas, stage, floor });
    this.ctx = canvas.getContext('2d');
    this.state = {
      name: '',
      asleep: 1,
      depth: 1,
      shake: 0,
      talk: false,
      read: 0,
      write: 0,
      bare: 0,
      arm: 'rest',
      open: 0,
      scarves: 0,
      footprints: 0,
      visitor: null,
      peek: false,
      inside: false, // everything below is only seen by people who got in
      flash: 0,
      confetti: 0,
      owner: '',
      letters: 0,
      letter: 0,
    };
    new ResizeObserver(() => this.#fit()).observe(stage);
    new IntersectionObserver(([entry]) => {
      this.#seen = entry.isIntersecting;
      this.#wake();
    }).observe(canvas);
    this.#still.addEventListener('change', () => this.#wake());
    this.#fit();
  }

  /** Change what is simply so: the name on the sign, the number of scarves… */
  set(changes) {
    const { footprints, name, inside } = this.state;
    Object.assign(this.state, changes);
    if (this.state.name !== name) this.#sign = null;
    if (this.state.footprints !== footprints || this.state.inside !== inside) this.#backdrop = null;
    this.#wake();
  }

  #fit() {
    const { width, height } = this.stage.getBoundingClientRect();
    const street = this.floor.getBoundingClientRect().height;
    if (width < 50 || street < 50) return; // not laid out yet
    // narrow screens show the part between the visitor and the door, wide ones more of the town
    const scale = Math.min(street / HEIGHT, width / 412);
    const span = width / scale;
    const middle = span < 560 ? 421 : 448;
    this.#view = { scale, left: middle - span / 2, right: middle + span / 2, top: HEIGHT - height / scale, width, height };
    this.ratio = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.ratio);
    this.canvas.height = Math.round(height * this.ratio);
    this.#backdrop = this.#sign = this.#welcome = null;
    this.onmove?.();
    this.#draw();
    this.#wake();
  }

  /** Where somebody's words belong, in pixels from the corner of the stage. `wall` is where something starts that they should not cover. */
  spot(who) {
    const { scale, left, right, top, width } = this.#view;
    const { inside } = this.state;
    const [x, y, wall] = who === 'dj' ? [this.#middle + PLACE.dj, GROUND - 108, right] : who === 'gus' ? [GUS.x - 6, GROUND - 176, SIGN.x - SIGN.w / 2] : [(this.state.visitor?.x ?? AT_THE_DOOR) + 4, GROUND - 122, inside ? right : GUS.x - 34];
    return { x: (x - left) * scale, y: (y - top) * scale, wall: (wall - left) * scale, width };
  }

  get #middle() {
    return (this.#view.left + this.#view.right) / 2;
  }

  /** Seconds since the lights went on. Everything that dances does it to this clock. */
  get now() {
    return (performance.now() - this.#started) / 1000;
  }

  /** Moves a number of the state to a new value. Resolves when it is there, or when nobody is looking. */
  #move(object, key, value, ms, shape = smooth) {
    if (this.#still.matches || !ms) {
      object[key] = value;
      this.#wake();
      return Promise.resolve();
    }
    this.#tweens.get(object)?.delete(key);
    const moves = this.#tweens.get(object) ?? new Map();
    this.#tweens.set(object, moves);
    const move = { from: object[key], to: value, start: performance.now(), ms, shape };
    moves.set(key, move);
    this.#wake();
    return wait(ms).then(() => {
      if (moves.get(key) !== move) return;
      moves.delete(key);
      object[key] = value;
    });
  }

  #advance() {
    const now = performance.now();
    for (const [object, moves] of this.#tweens) {
      for (const [key, { from, to, start, ms, shape }] of moves) object[key] = from + (to - from) * shape(Math.min(1, (now - start) / ms));
      if (!moves.size) this.#tweens.delete(object);
    }
  }

  #wake() {
    if (this.#frame || !this.#seen) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#advance();
      this.#draw();
      if (!this.#still.matches) this.#wake();
    });
  }

  #paintBackdrop() {
    const canvas = document.createElement('canvas');
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    const ctx = canvas.getContext('2d');
    this.#look(ctx);
    const p = pencil(ctx);
    if (this.state.inside) room(p, this.#view);
    else {
      street(p, this.#view);
      footprints(p, this.state.footprints, this.#view.left);
    }
    return canvas;
  }

  #look(ctx) {
    const { scale, left, top } = this.#view;
    const s = scale * this.ratio;
    ctx.setTransform(s, 0, 0, s, -left * s, -top * s);
    ctx.lineCap = ctx.lineJoin = 'round';
  }

  #draw() {
    if (!this.#view) return;
    const { ctx, state } = this;
    const { width } = this.#view;
    const still = this.#still.matches;
    const now = still ? 5 : this.now;
    this.#backdrop ??= this.#paintBackdrop();
    this.#sign ??= state.name && neonSign(state.name, this.#view.scale * this.ratio);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.#backdrop, 0, 0);
    this.#look(ctx);
    const p = pencil(ctx);
    const mood = { ...state, mouth: this.mouth?.() ?? null };
    if (state.inside) party(p, this.#view, (this.#welcome ??= neonSign("You're in", this.#view.scale * this.ratio)), mood, { now, still });
    else night(p, this.#view, this.#sign, mood, { now, still });
    if (state.flash > 0.01) {
      ctx.fillStyle = `rgba(255,232,170,${state.flash.toFixed(3)})`;
      ctx.fillRect(this.#view.left, this.#view.top, width / this.#view.scale, HEIGHT - this.#view.top);
    }
  }

  async #walk(guest, to, ms = Math.abs(to - guest.x) / WALK) {
    guest.dir = to < guest.x ? -1 : 1;
    this.#move(guest, 'step', guest.step + (ms / 1000) * 11, ms, (v) => v);
    await this.#move(guest, 'x', to, ms, (v) => v);
    guest.step = 0;
  }

  // ---- what can happen ----

  /** Snow on him as deep as the nap was long: a minute is a dusting, half a day a small hill. */
  bury(ms) {
    const minutes = Math.max(1, ms / 60_000);
    this.set({ asleep: 1, depth: 0.72 + Math.min(1, Math.log(minutes) / Math.log(720)) * 0.6 });
  }

  doze() {
    this.set({ depth: 0.72 });
    return this.#move(this.state, 'asleep', 1, 1800);
  }

  getUp() {
    if (this.state.asleep < 0.1) return Promise.resolve();
    this.#move(this.state, 'shake', 1, 120).then(() => this.#move(this.state, 'shake', 0, 520));
    return this.#move(this.state, 'asleep', 0, 640);
  }

  /** Somebody new comes down the street and stops in front of him. */
  async arrive(seed) {
    if (this.state.visitor) await this.leave();
    const guest = { x: Math.max(this.#view.left - 40, -60), dir: 1, step: 0, knocking: false, seed, prop: null, propped: 0, alpha: 1 };
    this.set({ visitor: guest, arm: 'rest' });
    await this.#walk(guest, AT_THE_DOOR);
  }

  async knock() {
    const { visitor: guest } = this.state;
    if (!guest) return;
    guest.knocking = true;
    this.#wake();
    await wait(620);
    guest.knocking = false;
    this.#wake();
  }

  /** Moves his mouth for as long as it takes to say this. Whoever interrupts him speaks for himself. */
  async talk(words, ms = Math.min(2600, 300 + words.length * 34)) {
    const line = {};
    this.set({ talk: line });
    await wait(ms);
    if (this.state.talk === line) this.set({ talk: false });
  }

  think(on) {
    return this.#move(this.state, 'read', on ? 1 : 0, 320);
  }

  /** Now it is serious. He takes his sunglasses off. */
  care(on = true) {
    return this.#move(this.state, 'bare', on ? 1 : 0, 500);
  }

  /** He has seen through them: what they carry shows why they came. */
  unmask(reason) {
    const { visitor: guest } = this.state;
    if (!guest) return;
    guest.prop = reason;
    this.#move(guest, 'propped', 1, 360);
  }

  async write() {
    await this.#move(this.state, 'write', 1, 260);
    await wait(this.#still.matches ? 0 : 1300);
    await this.#move(this.state, 'write', 0, 260);
  }

  /** The rope, the door, and then into the light. `whileBlind` happens when nobody can see anything. */
  async letIn(whileBlind) {
    const { visitor: guest } = this.state;
    this.set({ arm: 'wave' });
    await this.#move(this.state, 'open', 1, 520);
    if (!guest) return;
    await this.#walk(guest, DOOR.x - 22);
    guest.inside = true;
    this.#walk(guest, DOOR.x + 40, 700);
    await wait(this.#still.matches ? 0 : 420);
    await this.#blink(() => {
      this.set({ inside: true, open: 0, arm: 'rest', letter: 0, visitor: { ...guest, inside: false, happy: true, x: this.#view.left - 30, dir: 1, step: 0 } });
      this.#move(this.state, 'confetti', 1, 0).then(() => this.#move(this.state, 'confetti', 0, 6000));
      whileBlind?.();
    });
    await this.#walk(this.state.visitor, this.#middle + PLACE.guest);
  }

  /** Bright light, and while nobody can see anything, somewhere else. */
  async #blink(change) {
    await this.#move(this.state, 'flash', 1, 300);
    change();
    await this.#move(this.state, 'flash', 0, 520);
  }

  /** The letter flies onto the table with the lamp. */
  async putOnTable() {
    await this.#move(this.state, 'letter', 1, 900);
    this.set({ letter: 0, letters: this.state.letters + 1 });
  }

  goOutside(whileBlind) {
    return this.#blink(() => {
      this.set({ inside: false, visitor: null });
      whileBlind?.();
    });
  }

  shut() {
    return this.#move(this.state, 'open', 0, 420);
  }

  async sendAway() {
    this.set({ arm: 'stop' });
    await wait(this.#still.matches ? 0 : 900);
    await this.leave();
    this.set({ arm: 'rest' });
  }

  /** Off they go, down the street, leaving prints in the snow. */
  async leave() {
    const { visitor: guest } = this.state;
    if (!guest) return;
    await this.#walk(guest, this.#view.left - 40);
    if (this.state.visitor === guest) this.set({ visitor: null });
  }
}
