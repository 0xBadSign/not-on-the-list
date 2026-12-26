// Everything that can be drawn, one function per thing. No state in here: what a thing looks like depends only on
// what is passed in. Units are those of the street, see scene.js: the snow starts at y = GROUND.

import { layout } from './neon.js';

export const GROUND = 322;
export const DOOR = { x: 505, y: 172, w: 86, h: 152 };
export const GUS = { x: 386, size: 1.15 };
export const POSTS = [448, 492];
const WALL = { x: 330, y: 70, w: 470 };
export const SIGN = { x: 548, y: 122, w: 186, h: 78 };
const LAMP = 234;

export const INK = '#1c1a2b';
export const SNOW = '#e6eef6';
export const BULBS = ['#ffd76a', '#ff7ab5', '#6fd3ff', '#8fdc8a'];
export const PARTY = ['#e8638f', '#f0a04b', '#8f73d6', '#4fa9c9'];

const smooth = (v) => v * v * (3 - 2 * v);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** Always the same "random" number for the same seed. */
export const chance = (seed) => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Short names for the few things a canvas has to do here. */
export function pencil(ctx) {
  const path = (points, close) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };
  const p = {
    ctx,
    oval(x, y, rx, ry, fill) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    },
    dot: (x, y, r, fill) => p.oval(x, y, r, r, fill),
    box(x, y, w, h, fill, r = 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
    },
    line(points, color, width) {
      path(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    },
    shape(points, fill) {
      path(points, true);
      ctx.fillStyle = fill;
      ctx.fill();
    },
    arc(x, y, r, from, to, color, width) {
      ctx.beginPath();
      ctx.arc(x, y, r, from, to);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    },
    /** Soft light around a point. */
    glow(x, y, r, color, squash = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, squash);
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      light.addColorStop(0, color);
      light.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      ctx.fillStyle = light;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    },
    at(x, y, scale, draw, flip = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale * flip, scale);
      draw();
      ctx.restore();
    },
    faded(alpha, draw) {
      if (alpha <= 0.01) return;
      const before = ctx.globalAlpha;
      ctx.globalAlpha = before * Math.min(1, alpha);
      draw();
      ctx.globalAlpha = before;
    },
  };
  return p;
}

/** Sky, town, club and snow: everything that does not move. */
export function street(p, { left, right, top }) {
  const { ctx } = p;
  const sky = ctx.createLinearGradient(0, top, 0, GROUND);
  sky.addColorStop(0, '#121936');
  sky.addColorStop(0.55, '#1f2d5c');
  sky.addColorStop(1, '#3a4f8f');
  ctx.fillStyle = sky;
  ctx.fillRect(left, top, right - left, GROUND - top + 4);
  for (let i = 0; i < 90; i++) {
    const x = left + chance(i) * (right - left);
    const y = top + chance(i + 0.5) * (GROUND - top - 130);
    p.dot(x, y, 0.6 + chance(i + 0.2) * 0.9, `rgba(255,255,255,${(0.25 + chance(i + 0.7) * 0.6).toFixed(2)})`);
  }
  const moon = Math.min(right - 74, 1010);
  const high = right - left < 560 ? 6 : top + 62; // on a phone the title needs the top of the sky
  p.glow(moon, high, 90, 'rgba(243,236,208,.22)');
  p.dot(moon, high, 21, '#f3ecd0');
  p.dot(moon + 9, high - 6, 18.5, '#17204a');

  // the town: a row far away, a row closer by
  for (const [step, width, base, color, lit] of [[46, 44, 88, '#2a3a70', 0.25], [64, 60, 62, '#212d58', 0.5]]) {
    for (let x = Math.floor(left / step) * step; x < right; x += step) {
      const seed = x * 0.13 + step;
      const height = base * (0.55 + chance(seed) * 0.75);
      const y = GROUND - height;
      p.box(x, y, width, height + 4, color);
      if (chance(seed + 3) > 0.45) p.shape([[x - 3, y], [x + width / 2, y - 15], [x + width + 3, y]], color);
      p.box(x - 1, y - (chance(seed + 3) > 0.45 ? 0 : 2), width + 2, 3, 'rgba(230,238,246,.35)', 1.5);
      for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 3; column++) {
          const pane = chance(seed + row * 7 + column * 13);
          if (pane < lit && y + 12 + row * 17 < GROUND - 14) p.box(x + 8 + column * (width / 3.4), y + 12 + row * 17, 6.5, 8.5, pane < lit / 3 ? '#ffb45e' : '#f0c75e', 1);
        }
      }
    }
  }
  snowyPine(p, WALL.x + WALL.w + 58, 1);
  snowyPine(p, WALL.x + WALL.w + 236, 0.8);
  snowyPine(p, -96, 0.9);
  lamp(p, LAMP);
  club(p);

  ctx.fillStyle = SNOW;
  ctx.fillRect(left, GROUND - 2, right - left, 200);
  for (const [x, w] of [[-240, 170], [110, 150], [655, 130], [960, 190]]) p.oval(x, GROUND, w, 9, SNOW);
  p.glow(LAMP + 14, GROUND + 18, 130, 'rgba(255,220,140,.6)', 0.24);
}

function snowyPine(p, x, size) {
  p.at(x, GROUND, size, () => {
    p.box(-6, -20, 12, 24, '#4a3527');
    for (const [y, w] of [[-14, 46], [-50, 37], [-84, 27]]) {
      p.shape([[-w, y], [0, y - 56], [w, y]], '#1f4a44');
      p.shape([[-w * 0.45, y - 31], [0, y - 56], [w * 0.45, y - 31], [w * 0.2, y - 25], [0, y - 33], [-w * 0.22, y - 25]], '#dfe9f3');
    }
  });
}

function lamp(p, x) {
  p.glow(x, GROUND - 146, 120, 'rgba(255,214,130,.38)');
  p.line([[x, GROUND + 6], [x, GROUND - 132]], '#171527', 5);
  p.box(x - 8, GROUND - 4, 16, 10, '#171527', 3);
  p.shape([[x - 11, GROUND - 156], [x + 11, GROUND - 156], [x + 7, GROUND - 132], [x - 7, GROUND - 132]], '#ffe6a6');
  p.shape([[x - 15, GROUND - 156], [x, GROUND - 170], [x + 15, GROUND - 156]], '#171527');
  p.oval(x, GROUND - 164, 13, 4.5, SNOW);
}

function club(p) {
  const { ctx } = p;
  const { x, y, w } = WALL;
  p.box(x, y, w, GROUND - y + 4, '#43324f');
  ctx.beginPath();
  for (let row = 0; row * 16 < GROUND - y; row++) {
    ctx.moveTo(x, y + row * 16);
    ctx.lineTo(x + w, y + row * 16);
    for (let brick = (row % 2) * 16; brick < w; brick += 32) {
      ctx.moveTo(x + brick, y + row * 16);
      ctx.lineTo(x + brick, y + row * 16 + 16);
    }
  }
  ctx.strokeStyle = '#523f60';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const shade = ctx.createLinearGradient(x, 0, x + w, 0);
  shade.addColorStop(0, 'rgba(18,12,30,.45)');
  shade.addColorStop(0.25, 'rgba(18,12,30,0)');
  shade.addColorStop(0.8, 'rgba(18,12,30,0)');
  shade.addColorStop(1, 'rgba(18,12,30,.4)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, GROUND - y + 4);
  // roof
  p.box(x - 8, y - 6, w + 16, 12, '#2a1f33', 3);
  for (let i = 0; i < 14; i++) p.oval(x + 6 + i * 35.4, y - 6, 25, 8 + chance(i) * 4, SNOW);
  for (let i = 0; i < 26; i++) {
    const at = x + 4 + i * 18.2;
    const long = 5 + chance(i + 40) * 15;
    p.shape([[at - 2.4, y + 5], [at + 2.4, y + 5], [at, y + 5 + long]], 'rgba(214,230,246,.8)');
  }
  // door frame and step
  p.box(DOOR.x - 8, DOOR.y - 8, DOOR.w + 16, DOOR.h + 8, '#2a1f33', 4);
  p.box(DOOR.x - 14, GROUND - 5, DOOR.w + 28, 9, '#cfdae6', 4);
}

/** The windows of the club: somebody has a good time in there. */
function windows(p, now, still) {
  const { ctx } = p;
  for (const [i, x] of [640, 720].entries()) {
    p.box(x - 5, 196, 66, 74, '#2a1f33', 4);
    p.box(x, 201, 56, 64, PARTY[(i + (still ? 0 : Math.floor(now * 1.02))) % PARTY.length], 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 201, 56, 64);
    ctx.clip();
    for (let k = 0; k < 3; k++) dancer(p, x + 9 + k * 19, 268, still ? 0 : now * 6.4 + k * 1.9 + i, 'rgba(42,31,51,.78)', 0.72);
    ctx.restore();
    p.box(x + 26.5, 201, 3, 64, '#2a1f33');
    p.box(x, 230, 56, 3, '#2a1f33');
    p.oval(x + 28, 270, 36, 5.5, SNOW);
  }
}

export function dancer(p, x, foot, beat, color, size = 1) {
  const bob = Math.abs(Math.sin(beat)) * 6;
  const sway = Math.sin(beat) * 3;
  p.at(x + sway, foot - bob, size, () => {
    p.box(-9, -46, 18, 50, color, 8);
    p.dot(0, -55, 9, color);
    p.line([[-7, -40], [-16, -56 - bob]], color, 4.5);
    p.line([[7, -40], [15, -30 + bob]], color, 4.5);
  });
}

function fairyLights(p, now, still) {
  const from = WALL.x + 6;
  const step = 38;
  const { ctx } = p;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    ctx.moveTo(from + i * step, 86);
    ctx.quadraticCurveTo(from + i * step + step / 2, 100, from + (i + 1) * step, 86);
  }
  ctx.strokeStyle = '#1d1526';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 36; i++) {
    const along = (i % 3) / 3 + 1 / 6;
    const x = from + (Math.floor(i / 3) + along) * step;
    const y = 86 + 28 * along * (1 - along) + 3;
    const on = still || Math.sin(now * 2.2 + i * 2.4) > -0.55;
    const color = BULBS[i % 4];
    if (on) p.glow(x, y, 9, `${color.replace('#ffd76a', 'rgba(255,215,106,.5)').replace('#ff7ab5', 'rgba(255,122,181,.5)').replace('#6fd3ff', 'rgba(111,211,255,.5)').replace('#8fdc8a', 'rgba(143,220,138,.5)')}`);
    p.oval(x, y, 2.2, 3, on ? color : '#57475f');
  }
}

/** Splits a name over two rows if that makes it larger. */
function rowsOf(name) {
  const words = name.split(' ');
  if (words.length === 1) return [name];
  let best = [name];
  for (let cut = 1; cut < words.length; cut++) {
    const rows = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    if (Math.max(...rows.map((row) => layout(row).width)) < Math.max(...best.map((row) => layout(row).width))) best = rows;
  }
  return best;
}

/** The neon sign, once with all letters lit and once with the loose one dark. Glass is expensive, so it is drawn only once. */
export function neonSign(name, resolution) {
  const rows = rowsOf(name).map(layout);
  const letters = rows.flatMap((row) => row.letters);
  const loose = letters[Math.floor(letters.length * 0.75)];
  const size = Math.min(3.1, (SIGN.w - 26) / Math.max(...rows.map((row) => row.width)), rows.length > 1 ? 2.7 : 3.4);
  const step = 10 * size + 9;
  const height = rows.length * step + 13;
  const draw = (dark) => {
    const canvas = document.createElement('canvas');
    canvas.width = (SIGN.w + 60) * resolution;
    canvas.height = (height + 60) * resolution;
    const ctx = canvas.getContext('2d');
    ctx.scale(resolution, resolution);
    ctx.translate(30, 30);
    ctx.lineCap = ctx.lineJoin = 'round';
    const p = pencil(ctx);
    p.box(0, 0, SIGN.w, height, '#231a2c', 12);
    const tube = (path, color, light, widths) => {
      for (const [width, alpha, white] of widths) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = white ? '#fff' : light;
        ctx.lineWidth = width;
        ctx.stroke(path);
      }
      ctx.globalAlpha = 1;
    };
    const lit = (thin) => [[thin * 4.4, 0.1], [thin * 2.8, 0.2], [thin * 1.7, 0.45], [thin, 1], [thin * 0.34, 0.85, true]];
    const frame = new Path2D();
    frame.roundRect(4.5, 4.5, SIGN.w - 9, height - 9, 9);
    tube(frame, null, '#6fd3ff', lit(2.1));
    rows.forEach((row, r) => {
      const left = (SIGN.w - row.width * size) / 2;
      for (const letter of row.letters) {
        const path = new Path2D();
        path.addPath(new Path2D(letter.path), new DOMMatrix([size, 0, 0, size, left + letter.x * size, 11 + r * step]));
        tube(path, null, dark && letter === loose ? '#5a3a55' : '#ff7ab5', dark && letter === loose ? [[3, 1]] : lit(3.4));
      }
    });
    return canvas;
  };
  return { on: draw(false), off: draw(true), x: SIGN.x - SIGN.w / 2 - 30, y: SIGN.y - height / 2 - 30, w: SIGN.w + 60, h: height + 60, middle: [SIGN.x, SIGN.y] };
}

/** One letter has a loose contact. Every few seconds it gives up for a moment. */
const flickers = (now) => {
  const t = now % 8.5;
  return t < 0.07 || (t > 0.16 && t < 0.22) || (t > 0.4 && t < 2.1) || (t > 2.2 && t < 2.26);
};

function door(p, { open, now, still, peek }) {
  const { x, y, w, h } = DOOR;
  const { ctx } = p;
  const beat = still ? 0 : now * 6.4;
  if (open > 0.02) {
    const light = ctx.createLinearGradient(0, y, 0, y + h);
    light.addColorStop(0, '#fff0b8');
    light.addColorStop(1, '#ffc65a');
    ctx.fillStyle = light;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    p.line([[x + 43, y], [x + 43, y + 20]], '#8a5f36', 1.5);
    p.dot(x + 43, y + 29, 10, '#e9f3ff');
    for (let i = 0; i < 7; i++) p.dot(x + 36 + (i % 3) * 7, y + 24 + Math.floor(i / 3) * 5, 1.6, BULBS[(i + Math.floor(beat)) % 4]);
    for (const [i, at] of [18, 44, 69].entries()) dancer(p, x + at, y + h, beat + i * 2.1, ['#b5642f', '#9c4f38', '#c4762f'][i], 0.98);
    ctx.restore();
  } else {
    p.box(x, y, w, h, '#2a1f33');
  }
  // the light under the door when it is shut
  if (open < 0.5) p.box(x + 2, GROUND - 1.5, w - 4, 2.5, `rgba(255,198,90,${(0.55 + 0.3 * Math.abs(Math.sin(beat))).toFixed(2)})`, 1);
  const leaf = w * (1 - 0.86 * open);
  const right = x + w;
  p.box(right - leaf, y, leaf, h - 2, open > 0.5 ? '#8d2032' : '#b3283f', 3);
  if (leaf > w * 0.55) {
    const middle = right - leaf / 2;
    const squeeze = leaf / w;
    for (const [top, tall] of [[58, 36], [102, 38]]) p.box(middle - 30 * squeeze, y + top, 60 * squeeze, tall, 'rgba(0,0,0,.13)', 4);
    p.oval(middle, y + 32, 15 * squeeze, 15, '#2a1f33');
    p.oval(middle, y + 32, 11 * squeeze, 11, peek ? '#fff0b8' : '#ffc65a');
    if (peek) for (const eye of [-4, 4]) p.dot(middle + eye, y + 32, 1.7, INK);
    p.dot(right - leaf + 11 * squeeze, y + 88, 4, '#f0c75e');
  }
}

/** Warm light that falls out of the open door, and pink light from the sign. */
function lightOnSnow(p, { open, dark }) {
  const { ctx } = p;
  p.glow(SIGN.x, GROUND + 26, 190, `rgba(255,122,181,${dark ? 0.2 : 0.26})`, 0.24);
  if (open < 0.02) return;
  const { x, w } = DOOR;
  const light = ctx.createLinearGradient(0, GROUND, 0, GROUND + 76);
  light.addColorStop(0, `rgba(255,205,96,${(0.75 * open).toFixed(2)})`);
  light.addColorStop(1, 'rgba(255,205,96,0)');
  p.shape([[x, GROUND + 2], [x + w, GROUND + 2], [x + w + 34, GROUND + 76], [x - 62, GROUND + 76]], light);
}

/** The rope between the two posts. He takes it off for you if he has to. */
function rope(p, open) {
  const [a, b] = POSTS;
  for (const x of POSTS) {
    p.oval(x, GROUND + 7, 9, 3.4, '#b98d2c');
    p.line([[x, GROUND + 5], [x, GROUND - 42]], '#d9a93c', 4);
    p.dot(x, GROUND - 46, 5.4, '#f0c75e');
  }
  const { ctx } = p;
  ctx.beginPath();
  ctx.moveTo(a, GROUND - 38);
  if (open > 0.3) ctx.bezierCurveTo(a - 2, GROUND - 22, a - 6, GROUND - 6, a - 9, GROUND + 5);
  else ctx.quadraticCurveTo((a + b) / 2, GROUND - 6, b, GROUND - 38);
  ctx.strokeStyle = '#b3283f';
  ctx.lineWidth = 5.4;
  ctx.stroke();
}

/** Footprints of everybody who was sent away today. They all lead the same way. */
export function footprints(p, count, left) {
  const trails = Math.min(count, 6);
  for (let i = 0; i < trails; i++) {
    const y = GROUND + 16 + ((i * 5) % 6) * 10.5;
    const start = 246 - chance(i + 9) * 46;
    for (let k = 0; start - k * 21 > left; k++) {
      const x = start - k * 21;
      const side = y + Math.sin(x * 0.011 + i * 1.7) * 5 + (k % 2 ? 3 : -3);
      p.oval(x, side, 4.4, 2.5, 'rgba(112,136,176,.34)');
      p.oval(x + 6.2, side, 2.1, 1.9, 'rgba(112,136,176,.34)');
    }
  }
}

/** How far a mouth is open, from 0 to 1. As loud as he is right now, or just up and down when there is only a bubble. */
export const mouthOf = ({ talk, mouth = null, now, still }) => (!talk ? 0 : still ? 1 : (mouth ?? Number(Math.sin(now * 15) > -0.1)));

/**
 * The man himself. The snow on him is as deep as his sleep was long.
 * @param {{asleep: number, depth: number, shake: number, talk: boolean, mouth?: number | null, read: number, arm: 'rest'|'stop'|'wave', write: number, bare: number, scarves: number, now: number, still: boolean}} mood `bare` takes his sunglasses off, `mouth` is how far it is open while he talks
 */
export function gus(p, { asleep, depth, shake, talk, mouth = null, read, arm, write, bare, scarves, now, still }) {
  const jitter = still ? 0 : Math.sin(now * 46) * 2.6 * shake;
  p.oval(GUS.x, GROUND + 4, 62, 9, 'rgba(126,148,184,.45)');
  p.at(GUS.x + jitter, GROUND + 3, GUS.size, () => {
    const breath = still ? 0 : Math.sin(now * 1.7) * 0.5;
    for (const [y, r] of [[-34, 38], [-82, 27 + breath * 0.5], [-120, 20]]) {
      p.dot(0, y, r, '#c9d7e6');
      p.dot(-1.5, y - 1.5, r - 1.5, '#fdfeff');
      p.arc(0, y, r - 5, 0.35, 1.75, 'rgba(201,215,230,.9)', 3);
    }
    for (const y of [-86, -72, -48, -34]) p.dot(2, y, 2.6, INK);

    // clipboard arm
    const lift = read * 26 + write * 6;
    p.line([[-23, -84], [-41, -70 - lift * 0.6]], '#6b4a2f', 4);
    p.at(-49, -70 - lift, 1, () => {
      p.box(-13, -18, 26, 35, '#8a5f36', 2.5);
      p.box(-10, -13, 20, 27, '#fff', 1);
      p.box(-5, -20, 10, 5, '#c9ced6', 1.5);
      for (let i = 0; i < 5; i++) p.line([[-7, -8 + i * 4.6], [i % 2 ? 4 : 7, -8 + i * 4.6]], i === 1 && write > 0 ? '#b3283f' : '#a9b4c1', 1.4);
    });
    // the other arm
    const scribble = still ? 0 : Math.sin(now * 18) * 3 * write;
    const other =
      write > 0.4
        ? [[23, -84], [16, -66], [-30 + scribble, -74 - lift * 0.6]]
        : arm === 'stop'
          ? [[23, -84], [41, -92], [38, -112]]
          : arm === 'wave'
            ? [[23, -84], [43, -90], [66, -90]]
            : [[23, -84], [39, -70], [28, -57]];
    p.line(other, '#6b4a2f', 4);
    const [hx, hy] = other.at(-1);
    for (const [dx, dy] of [[-4, -5], [4, -5]]) p.line([[hx, hy], [hx + dx, hy + dy]], '#6b4a2f', 2.4);

    // scarves, all of them
    const colors = ['#2f8f7a', '#d9a93c', '#7a5bc4', '#d8543f'];
    for (let i = Math.min(scarves, 4) - 1; i >= 0; i--) {
      const y = -97 + i * 6.4;
      p.box(-19 - i * 1.6, y, 38 + i * 3.2, 7.4, colors[i], 3.7);
      p.box(9 + i * 3, y + 4, 8, 20 - i * 2, colors[i], 2.5);
      for (let k = 0; k < 3; k++) p.line([[10.5 + i * 3 + k * 2.5, y + 24 - i * 2], [10.5 + i * 3 + k * 2.5, y + 27.5 - i * 2]], colors[i], 1.3);
    }
    // bow tie
    p.shape([[0, -100], [-14, -108], [-14, -91]], '#d13b52');
    p.shape([[0, -100], [14, -108], [14, -91]], '#d13b52');
    p.dot(0, -100, 3.6, '#8f2136');

    // nose
    p.shape([[-3, -124], [-3, -115], [-27, -117]], '#ee8a3a');
    p.line([[-10, -120.6], [-9, -117.4]], '#d0702a', 1);
    p.line([[-16, -119.4], [-15.4, -117]], '#d0702a', 1);
    if (asleep > 0.55) {
      for (const eye of [-9, 8]) p.arc(eye, -126, 4, 0.25, 2.9, INK, 1.9);
    } else {
      const forehead = -16 * smooth(clamp(Math.max(asleep / 0.5, bare)));
      if (forehead < -5) for (const eye of [-9, 8]) p.dot(eye, -125, 2.8, INK);
      p.box(-18, -132 + forehead, 16, 11, INK, 3.4);
      p.box(2, -132 + forehead, 16, 11, INK, 3.4);
      p.line([[-3, -129 + forehead], [3, -129 + forehead]], INK, 2.6);
      p.line([[-15, -129.4 + forehead], [-10, -124.6 + forehead]], 'rgba(255,122,181,.75)', 1.5);
      p.line([[5, -129.4 + forehead], [10, -124.6 + forehead]], 'rgba(255,122,181,.75)', 1.5);
      p.line([[18, -122], [22, -114], [17, -108], [22, -102]], '#8fa3b8', 1.6);
      p.dot(18.4, -123, 2.4, '#5c6f85');
    }
    const open = mouthOf({ talk, mouth, now, still });
    if (open > 0.12) p.oval(-3, -109, 3.6 + open * 0.8, 0.8 + open * 2.6, INK);
    else p.line([[-8, -109], [3, -109]], INK, 1.9);

    // the snow of a long night
    if (asleep > 0.01) {
      const slide = (1 - asleep) * 74;
      p.faded(asleep * 1.7, () => {
        p.oval(0, -138 + slide, 21 * Math.min(1.12, depth), 9 * depth, '#eef5fb');
        p.oval(-21 - depth * 2, -100 + slide, 10 * depth, 6.4 * depth, '#eef5fb');
        p.oval(21 + depth * 2, -100 + slide, 10 * depth, 6.4 * depth, '#eef5fb');
        p.oval(-51, -89 + slide, 14, 4.5 * depth, '#eef5fb');
      });
      p.faded(asleep * 1.4, () => {
        p.oval(-6, -3, 66, 17 * depth ** 2, '#eef5fb');
        p.oval(24, -1, 44, 11 * depth ** 2, '#ebf2f9');
      });
    }
  });
}

function snoring(p, now, still) {
  const { ctx } = p;
  const z = new Path2D('M0 0H5.6L0 8H5.6');
  for (let i = 0; i < 3; i++) {
    const t = still ? 0.2 + i * 0.28 : (now * 0.33 + i / 3) % 1;
    ctx.save();
    ctx.translate(GUS.x + 26 + t * 30, GROUND - 158 - t * 44);
    const size = 0.9 + t * 1.1;
    ctx.scale(size, size);
    ctx.globalAlpha = Math.sin(t * Math.PI);
    ctx.strokeStyle = '#cfe0f2';
    ctx.lineWidth = 1.7;
    ctx.stroke(z);
    ctx.restore();
  }
}

const COATS = ['#3d8bd1', '#d8794a', '#5aa06a', '#8a6bd1', '#c9a22f', '#c65a86', '#4aa3a0'];
const FACES = ['#f0c8a0', '#e0ac7d', '#c68a5b', '#a06d47', '#80532f', '#f6d7b8'];
const HATS = ['#d8543f', '#f0c75e', '#ff9dc6', '#7fd0c4', '#e6eef6', '#f08a4b'];
const HAIR = ['#2b2130', '#5b3a22', '#c9752e', '#e3c06a', '#b9b3c4'];

/** Whoever is at the door. `prop` shows what they turned out to be, once he has seen through them. */
export function visitor(p, { x, dir, step, knocking, seed, prop, propped, happy, alpha = 1, now, still }) {
  const coat = prop === 'trick' ? '#33333d' : COATS[Math.floor(chance(seed) * COATS.length)];
  const face = FACES[Math.floor(chance(seed + 1) * FACES.length)];
  const pick = (list, n) => list[Math.floor(chance(seed + n) * list.length)];
  const hat = pick(HATS, 4);
  const hair = pick(HAIR, 5);
  const style = Math.floor(chance(seed + 2) * 3);
  const stride = still ? 0 : Math.sin(step) * 8;
  p.faded(alpha, () => {
    p.oval(x, GROUND + 8, 25, 5.4, 'rgba(126,148,184,.45)');
    p.at(x, GROUND + 6, 1.26, () => {
      p.line([[-5, -24], [-5 + stride, -1]], INK, 5.4);
      p.line([[5, -24], [5 - stride, -1]], INK, 5.4);
      p.box(-14.5, -67, 29, 48, coat, 10);
      p.box(-14.5, -26, 29, 6, 'rgba(0,0,0,.14)', 3);
      if (knocking) p.line([[9, -56], [26, -62 + (still ? 0 : Math.sin(now * 34) * 6)]], coat, 7);
      else p.line([[-9, -56], [-13, -36]], coat, 7);

      if (prop === 'trick') {
        p.oval(0, -78, 15.5, 16.5, coat);
        p.oval(4, -77, 10.5, 11.5, face);
        p.box(-3, -82, 17, 6.5, INK, 2.5);
        p.dot(8, -78.6, 1.5, '#fff');
      } else {
        p.dot(0, -78, 12.4, face);
        const { ctx } = p;
        const cap = (fill, r = 13) => {
          ctx.beginPath();
          ctx.arc(0, -80, r, Math.PI, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
        };
        p.box(-13, -80, 8, 14, hair, 4);
        if (style === 0) {
          cap(hat);
          p.box(-13.8, -84, 27.6, 5.4, '#fff', 2.7);
          p.dot(0, -95, 4.8, '#fff');
        } else if (style === 1) {
          cap(hat, 13.2);
          p.box(1, -84, 19, 4.2, hat, 2.1);
          p.dot(0, -93, 1.8, 'rgba(0,0,0,.25)');
        } else {
          cap(hair, 13.4);
          p.dot(-4, -93, 5.6, hair);
        }
        p.dot(6.4, -78, 1.7, INK);
        if (happy) p.arc(5.4, -74.6, 3.4, 0.15, 2.3, INK, 1.6);
        else p.line([[4, -71.4], [8.4, -72.4]], INK, 1.6);
        p.box(-11, -69, 22, 6.4, pick(HATS, 3), 3.2);
      }
      if (prop && propped > 0.02) p.at(0, 0, smooth(propped), () => PROPS[prop]?.(p, { coat, now, still }));
    }, dir);
  });
}

const PROPS = {
  expected(p, { coat }) {
    p.line([[9, -54], [24, -49]], coat, 7);
    p.at(30, -60, 1, () => {
      p.box(-12, -8, 24, 16, '#ffd76a', 2.5);
      p.line([[-7, -2.6], [7, -2.6]], '#9a6a00', 1.5);
      p.line([[-7, 2.4], [2, 2.4]], '#9a6a00', 1.5);
    });
  },
  business(p, { coat }) {
    p.line([[9, -54], [23, -41]], coat, 7);
    p.box(13, -57, 28, 19, '#fff8e4', 2);
    p.line([[14, -56], [27, -46], [40, -56]], '#cdbd95', 1.6);
    p.dot(27, -46.5, 3.6, '#c02c44');
  },
  selling(p, { coat }) {
    p.shape([[-3, -65], [3, -65], [5, -46], [0, -41], [-5, -46]], '#d13b52');
    p.line([[9, -54], [18, -33]], coat, 7);
    p.box(7, -33, 27, 19, '#7a4a2b', 3);
    p.box(16, -37, 9, 5, '#5b3620', 2);
    p.box(19, -26, 3.5, 5, '#f0c75e', 1);
  },
  trick(p, { coat }) {
    p.line([[9, -54], [24, -47]], coat, 7);
    p.line([[24, -47], [38, -55]], '#c9ced6', 3);
    p.dot(24, -46, 3.4, '#c9ced6');
  },
  question(p, { coat }) {
    p.line([[9, -54], [22, -46]], coat, 7);
    p.line([[23, -34], [23, -78]], '#8a5f36', 2.6);
    p.box(11, -98, 24, 23, '#fff', 4);
    p.ctx.save();
    p.ctx.translate(19.6, -94);
    p.ctx.scale(1.4, 1.4);
    p.ctx.strokeStyle = '#b3283f';
    p.ctx.lineWidth = 1.7;
    p.ctx.stroke(new Path2D('M0 2.6A2.6 2.6 0 0 1 5.2 2.6C5.2 4.8 2.6 4.6 2.6 7M2.6 9.9V10'));
    p.ctx.restore();
  },
  friendly(p, { coat }) {
    p.line([[9, -54], [23, -44]], coat, 7);
    for (const [x, y, c] of [[21, -62, '#ff7ab5'], [28, -66, '#ffd76a'], [33, -58, '#d13b52']]) {
      p.line([[25, -42], [x, y]], '#3f8f4a', 1.8);
      for (let i = 0; i < 5; i++) p.dot(x + Math.cos(i * 1.257) * 3, y + Math.sin(i * 1.257) * 3, 2.3, c);
      p.dot(x, y, 1.9, '#fff');
    }
  },
  rude(p, { now, still }) {
    p.oval(0, -74, 11.6, 7, 'rgba(209,59,82,.45)');
    for (const side of [-1, 1]) p.dot(side * 17, -92 - (still ? 0 : (now * 14 + side * 4) % 12), 3.4, 'rgba(255,255,255,.75)');
  },
  chat(p, { coat }) {
    p.line([[9, -54], [22, -46]], coat, 7);
    p.box(17, -56, 12, 14, '#fff', 2.5);
    p.arc(30, -49, 3.6, -1.4, 1.4, '#fff', 2.2);
    p.box(17, -52, 12, 4, '#d8794a', 0);
  },
};

function snowfall(p, { left, right, top, now, still }) {
  const width = right - left;
  const tall = GROUND + 78 - top;
  const flakes = Math.min(150, Math.round(width / 8));
  const { ctx } = p;
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  ctx.beginPath();
  for (let i = 0; i < flakes; i++) {
    const r = i % 4 ? 1.25 : 2.1;
    const x = left + ((i * 97.3 + (still ? 0 : Math.sin(now * 0.7 + i) * 12) + width * 2) % width);
    const y = top + ((i * 53.7 + (still ? 0 : now * (15 + (i % 5) * 7))) % tall);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** The guest between the open door and the party: only what the door does not hide. */
function inTheDoor(p, open, draw) {
  p.ctx.save();
  p.ctx.beginPath();
  p.ctx.rect(DOOR.x, DOOR.y, DOOR.w * open, DOOR.h + 6);
  p.ctx.clip();
  draw();
  p.ctx.restore();
}

/** Everything in front of the backdrop, from the back to the front. `state` is described in scene.js. */
export function night(p, view, sign, state, { now, still }) {
  const dark = !still && flickers(now);
  windows(p, now, still);
  fairyLights(p, now, still);
  if (sign) {
    const { on, off, x, y, w, h, middle } = sign;
    p.glow(...middle, 170, `rgba(255,122,181,${dark ? 0.2 : 0.3})`, 0.6);
    p.ctx.drawImage(dark ? off : on, x, y, w, h);
  }
  lightOnSnow(p, { open: state.open, dark });
  door(p, { open: state.open, now, still, peek: state.peek });
  const guest = state.visitor;
  if (guest?.inside) inTheDoor(p, state.open, () => visitor(p, { ...guest, now, still }));
  else if (guest) visitor(p, { ...guest, now, still });
  gus(p, { ...state, now, still });
  rope(p, state.open);
  if (state.asleep > 0.9) snoring(p, now, still);
  snowfall(p, { ...view, now, still });
}
