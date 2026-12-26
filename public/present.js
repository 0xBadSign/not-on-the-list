// Him as a present: a club with a bow on the roof and somebody else's name over the door. What can be kept as a picture
// is the same drawing that moves on the page.

import { GROUND, neonSign, night, pencil, street } from './drawings.js';
import { layout, signFor } from './neon.js';

const WIDTH = 1600;
const HEIGHT = 900;
const SCALE = HEIGHT / 400; // the street is 400 units high, see scene.js
const LEFT = 150;
const DOWN = 60;
const VIEW = { left: LEFT, right: LEFT + WIDTH / SCALE, top: -DOWN / SCALE };
const TEXT = 'system-ui, "Segoe UI", sans-serif';
const HAND = 'Georgia, "Times New Roman", serif';
const RIBBON = { x: 607, y: 176, wide: 20 }; // where it runs down the wall and along it

const units = (ctx, size) => ctx.setTransform(SCALE * size, 0, 0, SCALE * size, -LEFT * SCALE * size, DOWN * size);

/** Uses the largest size at which the text is not wider than `width`. */
function fit(ctx, text, width, size, font) {
  ctx.font = font(size);
  const wide = ctx.measureText(text).width;
  if (wide > width) ctx.font = font((size * width) / wide);
}

function ribbon(p) {
  const { x, y, wide } = RIBBON;
  const middle = x + wide / 2;
  const satin = (left, top, w, h, down) => {
    p.box(left, top, w, h, '#cf3049');
    if (down) p.box(left + 3, top, 3, h, 'rgba(255,190,200,.42)');
    else p.box(left, top + 3, w, 2.6, 'rgba(255,190,200,.42)');
    if (down) p.box(left + w - 3.5, top, 3.5, h, 'rgba(70,8,24,.3)');
    else p.box(left, top + h - 3, w, 3, 'rgba(70,8,24,.3)');
  };
  satin(330, y, 167, 15); // not over the door, somebody has to get in
  satin(599, y, 201, 15);
  satin(x, 66, wide, GROUND - 68, true);

  // the bow on the roof
  const { ctx } = p;
  const loop = (flip) =>
    p.at(middle, 58, 1, () => {
      ctx.beginPath();
      ctx.moveTo(4, 6);
      ctx.bezierCurveTo(20, 30, 44, 46, 58, 40);
      ctx.lineTo(50, 30);
      ctx.lineTo(62, 24);
      ctx.bezierCurveTo(46, 22, 26, 12, 6, -4);
      ctx.fillStyle = '#b3283f';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(16, -44, 62, -50, 66, -20);
      ctx.bezierCurveTo(68, 6, 26, 16, 0, 4);
      ctx.fillStyle = '#e03c56';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.bezierCurveTo(24, -27, 50, -32, 54, -17);
      ctx.bezierCurveTo(54, -4, 32, 3, 12, -4);
      ctx.fillStyle = '#8c1b30';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(13, -17);
      ctx.bezierCurveTo(24, -36, 48, -41, 57, -31);
      ctx.strokeStyle = 'rgba(255,205,213,.75)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }, flip);
  loop(-1);
  loop(1);
  p.box(middle - 11, 45, 22, 22, '#e03c56', 7);
  p.box(middle - 7, 48, 4, 15, 'rgba(255,205,213,.7)', 2);
}

/** Hangs on the wall beside the sign. */
function tag(p, name) {
  const { ctx } = p;
  p.line([[RIBBON.x + 12, 66], [661, 109]], '#f3d79a', 1.6);
  ctx.save();
  ctx.translate(654, 104);
  ctx.rotate(0.07);
  ctx.shadowColor = 'rgba(12,6,24,.6)';
  ctx.shadowBlur = 12 * SCALE;
  ctx.shadowOffsetY = 4 * SCALE;
  p.shape([[12, 0], [138, 0], [138, 58], [12, 58], [0, 44], [0, 14]], '#fff8e4');
  ctx.shadowColor = 'transparent';
  p.dot(9, 9 + 4, 3.4, '#43324f');
  ctx.fillStyle = '#6d6857';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 13px ${HAND}`;
  ctx.fillText('for', 20, 20);
  ctx.fillStyle = '#1c1a2b';
  const font = (size) => `italic 700 ${size}px ${HAND}`;
  ctx.font = font(20);
  const cut = ctx.measureText(name).width > 110 ? name.lastIndexOf(' ') : -1;
  const rows = cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name];
  fit(ctx, rows.toSorted((a, b) => ctx.measureText(b).width - ctx.measureText(a).width)[0], 112, rows.length > 1 ? 18 : 30, font);
  rows.forEach((row, i) => ctx.fillText(row, 19, rows.length > 1 ? 35 + i * 16.5 : 46));
  ctx.restore();
}

function words(ctx, name, address) {
  ctx.save();
  ctx.translate(52, 46);
  ctx.scale(4.7, 4.7);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#f2f9ff';
  ctx.lineWidth = 1.35;
  ctx.shadowColor = 'rgba(111,211,255,.95)';
  ctx.shadowBlur = 16;
  for (const { x, path } of layout('Not on the list').letters) {
    ctx.translate(x, 0);
    ctx.stroke(new Path2D(path));
    ctx.translate(-x, 0);
  }
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  const [before, after] = name ? ['He says no, so ', " doesn't have to."] : ["He says no, so you don't have to.", ''];
  fit(ctx, before + name + after, 820, 38, (size) => `600 ${size}px ${TEXT}`);
  const strong = ctx.font;
  let x = 48;
  for (const [text, font, color] of [[before, strong.replace('600', '400'), '#d3def2'], [name, strong, '#fff'], [after, strong.replace('600', '400'), '#d3def2']]) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, x, 156);
    x += ctx.measureText(text).width;
  }
  ctx.font = `600 25px ${TEXT}`;
  ctx.fillStyle = '#4f5a76';
  ctx.fillText(address, 48, HEIGHT - 34);
}

/** All he ever says to salespeople. */
function no(ctx) {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(352, 318, 148, 88, 26);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(456, 404);
  ctx.lineTo(502, 434);
  ctx.lineTo(490, 390);
  ctx.fill();
  ctx.fillStyle = '#1c1a2b';
  ctx.font = `650 46px ${TEXT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('No.', 386, 364);
}

export class Present {
  #still = matchMedia('(prefers-reduced-motion: reduce)');
  #name = '';
  #layers = null;
  #frame = 0;
  #seen = false;

  constructor({ canvas, seed, address }) {
    Object.assign(this, { canvas, address });
    this.state = { asleep: 0, depth: 1, shake: 0, talk: false, read: 0, write: 0, bare: 0, arm: 'stop', open: 0, scarves: 0, visitor: { x: 254, dir: 1, step: 0, knocking: false, seed, prop: 'selling', propped: 1 } };
    new ResizeObserver(() => this.#fit()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.#seen = entry.isIntersecting;
      this.#wake();
    }).observe(canvas);
  }

  /** @returns {boolean} whether glass can be bent to this name at all */
  for(name) {
    this.#name = name.trim();
    this.#layers = null;
    this.#wake();
    return !this.#name || Boolean(layout(signFor(this.#name)).letters.length);
  }

  #fit() {
    const size = (this.canvas.clientWidth * Math.min(2, devicePixelRatio || 1)) / WIDTH;
    if (!size) return;
    this.canvas.width = Math.round(WIDTH * size);
    this.canvas.height = Math.round(HEIGHT * size);
    this.#layers = null;
    this.#wake();
  }

  #wake() {
    if (this.#frame || !this.#seen) return;
    this.#frame = requestAnimationFrame((time) => {
      this.#frame = 0;
      const size = this.canvas.width / WIDTH;
      this.#layers ??= this.#prepare(size);
      this.#draw(this.canvas.getContext('2d'), size, this.#layers, { now: this.#still.matches ? 5 : time / 1000, still: this.#still.matches });
      if (!this.#still.matches) this.#wake();
    });
  }

  /** What does not move. */
  #prepare(size) {
    const backdrop = document.createElement('canvas');
    backdrop.width = Math.round(WIDTH * size);
    backdrop.height = Math.round(HEIGHT * size);
    const ctx = backdrop.getContext('2d');
    units(ctx, size);
    ctx.lineCap = ctx.lineJoin = 'round';
    const p = pencil(ctx);
    street(p, VIEW);
    ribbon(p);
    tag(p, this.#name || 'you');
    ctx.setTransform(size, 0, 0, size, 0, 0);
    words(ctx, this.#name, this.address);
    return { backdrop, sign: neonSign(signFor(this.#name) || 'Your name', SCALE * size) };
  }

  #draw(ctx, size, { backdrop, sign }, when) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0);
    units(ctx, size);
    ctx.lineCap = ctx.lineJoin = 'round';
    night(pencil(ctx), VIEW, sign, this.state, when);
    ctx.setTransform(size, 0, 0, size, 0, 0);
    no(ctx);
  }

  /** @returns {Promise<Blob>} */
  picture() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.#draw(canvas.getContext('2d'), 1, this.#prepare(1), { now: 5, still: true });
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }
}
