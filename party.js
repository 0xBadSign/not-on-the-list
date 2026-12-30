// Behind the red door. Nobody gets to see this who is not on the list. Units are those of the street: the floor starts
// at y = GROUND. Everything is placed from the middle of the room, so a phone shows the best part of it.

import { BULBS, GROUND, GUS, INK, PARTY, SNOW, chance, dancer, gus, mouthOf, visitor } from './drawings.js';
import { layout } from './neon.js';

/** Seconds from one kick of the drum to the next. The dancers in the windows move to the same one. */
export const BEAT = Math.PI / 6.4;
export const PLACE = { window: -150, portrait: -62, guest: -66, table: 30, ball: 126, dj: 148, tree: 318 };
const SIGN = { x: -6, y: 38 };
const WOOD = '#8a5a3c';
/** Where the crowd leaves some room. */
const KEEP_CLEAR = [['window', 62], ['guest', 58], ['table', 58], ['dj', 76], ['tree', 70]];

const middle = ({ left, right }) => (left + right) / 2;

/** What does not move: walls, bar, and the picture of a colleague who never comes in. */
export function room(p, view) {
  const { left, right, top } = view;
  const mid = middle(view);
  const { ctx } = p;
  const wall = ctx.createLinearGradient(0, top, 0, GROUND);
  wall.addColorStop(0, '#1b1230');
  wall.addColorStop(1, '#6b2e50');
  ctx.fillStyle = wall;
  ctx.fillRect(left, top, right - left, GROUND + 90 - top);
  p.box(left, GROUND - 70, right - left, 70, '#3b1d30');
  const panels = Math.ceil((right - left) / 92);
  for (let i = -panels; i < panels; i++) p.box(mid + i * 46 + 4, GROUND - 60, 38, 50, '#4a2439', 3);
  p.box(left, GROUND - 75, right - left, 5, WOOD);
  bar(p, mid - 330);
  portrait(p, mid + PLACE.portrait, 140);
}

function bar(p, x) {
  for (const y of [148, 188, 228]) {
    for (let i = 0; i < 9; i++) {
      const tall = 15 + chance(i + y) * 10;
      const glass = [...PARTY, ...BULBS][Math.floor(chance(i * 3 + y) * 8)];
      p.box(x - 64 + i * 15, y - tall, 9, tall, glass, 2);
      p.box(x - 61.5 + i * 15, y - tall - 7, 4, 9, glass, 1.5);
    }
    p.box(x - 74, y, 148, 4, WOOD, 1);
  }
  p.box(x - 90, GROUND - 56, 180, 64, '#26121f', 3);
  p.box(x - 97, GROUND - 63, 194, 8, WOOD, 3);
}

/** Employee of the month. Every month. */
function portrait(p, x, y) {
  const { ctx } = p;
  p.box(x - 27, y - 36, 54, 72, '#d9a93c', 3);
  p.box(x - 23, y - 32, 46, 52, '#7fb6d9');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 23, y - 32, 46, 52);
  ctx.clip();
  p.at(x - GUS.x / 2, y - 106, 0.5, () => gus(p, { asleep: 0, depth: 1, shake: 0, talk: false, read: 0, write: 0, bare: 0, arm: 'rest', scarves: 0, now: 0, still: true }));
  ctx.restore();
  ctx.fillStyle = '#4a2f00';
  ctx.textAlign = 'center';
  ctx.font = '700 5.2px system-ui, sans-serif';
  ctx.fillText('EMPLOYEE', x, y + 27);
  ctx.fillText('OF THE MONTH', x, y + 33);
  ctx.textAlign = 'left';
}

/** He is still out there. Somebody has to be. */
function lookOutside(p, x, { scarves, now, still }) {
  const { ctx } = p;
  p.box(x - 47, 136, 94, 106, '#2a1f33', 5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 41, 142, 82, 94);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 142, 0, 236);
  sky.addColorStop(0, '#121936');
  sky.addColorStop(1, '#3a4f8f');
  ctx.fillStyle = sky;
  ctx.fillRect(x - 41, 142, 82, 94);
  p.glow(x - 30, 176, 46, 'rgba(255,214,130,.55)');
  for (const [cx, cy, r] of [[x + 5, 250, 38], [x + 5, 207, 24], [x + 5, 174, 17]]) {
    p.dot(cx, cy, r, '#c9d7e6');
    p.dot(cx - 1.5, cy - 1.5, r - 1.5, '#fdfeff');
  }
  p.line([[x - 17, 205], [x - 32, 214]], '#6b4a2f', 3.4);
  p.line([[x + 27, 205], [x + 40, 212]], '#6b4a2f', 3.4);
  p.line([[x - 9, 189], [x + 19, 189]], '#b3283f', 3.4);
  for (let i = 0; i < Math.min(scarves, 4); i++) p.box(x - 13 - i, 190 + i * 5, 36 + i * 2, 5.6, ['#2f8f7a', '#d9a93c', '#7a5bc4', '#d8543f'][i], 2.8);
  p.line([[x + 19, 172], [x + 23, 180], [x + 18, 186], [x + 23, 193]], '#8fa3b8', 1.5);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 16; i++) p.dot(x - 41 + ((i * 37 + (still ? 0 : Math.sin(now * 0.7 + i) * 5)) % 82), 142 + ((i * 29 + (still ? 0 : now * (14 + (i % 4) * 5))) % 94), i % 3 ? 1 : 1.7, 'rgba(255,255,255,.9)');
  p.oval(x, 240, 50, 8, SNOW);
  ctx.restore();
  p.box(x - 1.3, 142, 2.6, 94, '#2a1f33');
  p.box(x - 41, 170, 82, 2.6, '#2a1f33');
  p.box(x - 52, 240, 104, 6, WOOD, 2);
}

function ball(p, x, y, top, { now, still }) {
  const { ctx } = p;
  const turn = still ? 0 : now * 1.6;
  p.line([[x, top], [x, y - 22]], '#0f0a18', 1.6);
  p.glow(x, y, 74, 'rgba(220,235,255,.35)');
  p.dot(x, y, 23, '#8fa3c4');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 23, 0, Math.PI * 2);
  ctx.clip();
  for (let row = -4; row <= 4; row++) {
    const wide = Math.sqrt(Math.max(0, 23 ** 2 - (row * 5.2) ** 2));
    for (let i = 0; i < 9; i++) {
      // tiles turn around the ball, so they are narrow at its edges
      const angle = ((i + (turn % 1)) / 9) * Math.PI;
      const shine = chance(row * 31 + ((i - Math.floor(turn) + 900) % 18));
      p.box(x - Math.cos(angle) * wide, y + row * 5.2 - 2.3, Math.max(0.8, Math.sin(angle) * wide * 0.3), 4.5, shine > 0.82 ? '#fff' : shine > 0.5 ? '#dbe7f7' : '#aebed8');
    }
  }
  ctx.restore();
}

/** The light the ball throws around: beams through the room and spots on the wall. */
function lights(p, x, y, { left, right, top }, { now, still }) {
  const turn = still ? 0.6 : now * 0.4;
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 2 + Math.sin(turn + i * 1.05) * 1.45;
    const reach = 520;
    p.shape([[x, y], [x + Math.cos(angle - 0.055) * reach, y + Math.sin(angle - 0.055) * reach], [x + Math.cos(angle + 0.055) * reach, y + Math.sin(angle + 0.055) * reach]], ['rgba(111,211,255,.1)', 'rgba(255,122,181,.11)', 'rgba(255,215,106,.1)'][i % 3]);
  }
  const width = right - left;
  for (let i = 0; i < 34; i++) {
    const at = left + ((i * 83.7 + (still ? 0 : now * 34)) % width);
    p.oval(at, top + chance(i + 3) * (GROUND - 80 - top), 6 + chance(i) * 4, 4 + chance(i) * 3, ['rgba(255,255,255,.17)', 'rgba(255,215,106,.2)', 'rgba(111,211,255,.18)', 'rgba(255,122,181,.2)'][i % 4]);
  }
}

function floor(p, view, beat) {
  const { left, right } = view;
  const mid = middle(view);
  p.box(left, GROUND - 4, right - left, 100, '#1a0d19');
  const rows = [GROUND - 3, GROUND + 14, GROUND + 38, GROUND + 80];
  const wide = (y) => 50 * (1 + (y - GROUND) / 95);
  const count = Math.ceil((right - left) / 2 / 48) + 1;
  for (let r = 0; r < 3; r++) {
    const [a, b] = [rows[r] + 1, rows[r + 1] - 1];
    for (let i = -count; i < count; i++) {
      const lit = chance(i * 7.3 + r * 13.1 + beat * 3.7) > 0.52;
      p.faded(lit ? 0.85 : 0.22, () => p.shape([[mid + i * wide(a) + 1, a], [mid + (i + 1) * wide(a) - 1, a], [mid + (i + 1) * wide(b) - 1.5, b], [mid + i * wide(b) + 1.5, b]], PARTY[Math.abs(i * 3 + r * 5 + beat) % 4]));
    }
  }
}

/** DJ Checkpoint. Whatever goes wrong, they can always go back to the last good part. */
function dj(p, x, { now, still, open }) {
  const bob = still ? 0 : Math.abs(Math.sin(now * 6.4)) * 4;
  p.oval(x, GROUND + 8, 62, 7, 'rgba(0,0,0,.35)');
  p.at(x, GROUND - 44 + bob, 1, () => {
    p.oval(0, -14, 20, 28, INK);
    p.oval(0, -10, 13.5, 21, '#f4f7fb');
    p.dot(0, -42, 14.5, INK);
    for (const side of [-1, 1]) {
      p.oval(side * 5, -41, 5.6, 6.2, '#f4f7fb');
      p.dot(side * 4.4, -41.5, 1.9, INK);
    }
    if (open > 0.12) p.shape([[-4, -36.5], [4, -36.5], [0, -31 + open * 5]], '#a5521f');
    p.shape([[-4.6, -37.6], [4.6, -37.6], [0, -31 - open * 2]], '#f0a04b');
    p.arc(0, -44, 16, Math.PI, Math.PI * 2, '#d13b52', 3.4);
    p.box(-20, -48, 7, 14, '#d13b52', 3);
    p.box(13, -48, 7, 14, '#d13b52', 3);
    p.line([[-17, -22], [-30, 2]], INK, 6.5);
    p.line([[17, -22], [28, still ? -12 : -14 - Math.sin(now * 12.8) * 5]], INK, 6.5);
  });
  p.box(x - 52, GROUND - 48, 104, 54, '#231a2c', 5);
  p.box(x - 57, GROUND - 52, 114, 8, '#3d2f4c', 3);
  for (const side of [-1, 1]) p.oval(x + side * 32, GROUND - 53, 17, 3.6, '#11101a');
  const { ctx } = p;
  const { width, letters } = layout('DJ checkpoint');
  ctx.save();
  ctx.translate(x - width * 0.42, GROUND - 36);
  ctx.scale(0.84, 0.84);
  for (const [color, thick] of [['rgba(111,211,255,.25)', 4.6], ['#6fd3ff', 1.7]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    for (const letter of letters) {
      ctx.translate(letter.x, 0);
      ctx.stroke(new Path2D(letter.path));
      ctx.translate(-letter.x, 0);
    }
  }
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const loud = still ? 0.4 : 0.15 + 0.85 * Math.abs(Math.sin(now * 6.4 + i * 1.3) * Math.sin(now * 2.3 + i));
    p.box(x - 42 + i * 7.2, GROUND - 2 - loud * 16, 5, loud * 16, BULBS[i % 4], 1);
  }
}

const envelope = (p, x, y, turn = 0) => {
  p.ctx.save();
  p.ctx.translate(x, y);
  p.ctx.rotate(turn);
  p.box(-13, -8.5, 26, 17, '#fffdf5', 1.5);
  p.line([[-12, -7.5], [0, 1.5], [12, -7.5]], '#c9bfa6', 1.2);
  p.dot(0, 1.4, 2.6, '#b3283f');
  p.ctx.restore();
};

/** The table with the lamp. Whatever is put there reaches the owner. */
function table(p, x, owner, letters) {
  const { ctx } = p;
  p.oval(x, GROUND + 9, 34, 5, 'rgba(0,0,0,.35)');
  p.box(x - 4, GROUND - 34, 8, 42, '#26121f');
  p.oval(x, GROUND + 7, 19, 3.6, '#26121f');
  p.oval(x, GROUND - 34, 50, 9.5, '#cdbfae');
  p.oval(x, GROUND - 37, 50, 9.5, '#f7efe2');
  // lamp
  p.glow(x + 30, GROUND - 66, 62, 'rgba(255,214,130,.55)');
  p.line([[x + 30, GROUND - 38], [x + 30, GROUND - 60]], WOOD, 2.6);
  p.shape([[x + 19, GROUND - 58], [x + 41, GROUND - 58], [x + 35, GROUND - 76], [x + 25, GROUND - 76]], '#ffd76a');
  for (let i = 0; i < Math.min(letters, 6); i++) envelope(p, x - 24 + (i % 2) * 3, GROUND - 42 - i * 3.2, (chance(i + 2) - 0.5) * 0.5);
  // whose table it is
  ctx.font = '700 9px system-ui, sans-serif';
  const wide = Math.min(74, ctx.measureText(owner).width + 12);
  p.box(x + 2 - wide / 2, GROUND - 32, wide, 14, '#231a2c', 2.5);
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'center';
  ctx.fillText(owner, x + 2, GROUND - 21.8, wide - 8);
  ctx.textAlign = 'left';
}

function tree(p, x, { now, still }) {
  p.box(x - 7, GROUND - 18, 14, 24, '#4a3527');
  for (const [y, w] of [[-10, 62], [-58, 50], [-104, 37]]) p.shape([[x - w, GROUND + y], [x, GROUND + y - 74], [x + w, GROUND + y]], '#1f4a44');
  for (let i = 0; i < 21; i++) {
    const y = 16 + chance(i + 0.3) * 146;
    const reach = 54 * (1 - y / 190);
    const on = still || Math.sin(now * 3.2 + i * 2.1) > -0.3;
    p.dot(x + (chance(i + 7) * 2 - 1) * reach, GROUND - y, 3.1, on ? BULBS[i % 4] : '#2f5f57');
  }
  p.glow(x, GROUND - 184, 26, 'rgba(255,215,106,.7)');
  p.dot(x, GROUND - 184, 5.5, '#ffd76a');
}

function confetti(p, { left, right, top }, amount, now) {
  const { ctx } = p;
  for (let i = 0; i < 90 * amount; i++) {
    ctx.save();
    ctx.translate(left + ((i * 61.7 + Math.sin(now * 2 + i) * 9 + 4000) % (right - left)), top + ((i * 47.3 + now * (90 + (i % 7) * 16)) % (GROUND + 60 - top)));
    ctx.rotate(now * 4 + i);
    p.box(-3.4, -1.6, 6.8, 3.2, BULBS[i % 4]);
    ctx.restore();
  }
}

/** The whole evening inside, from the wall to the front row. `state` is described in scene.js. */
export function party(p, view, sign, state, { now, still }) {
  const mid = middle(view);
  const beat = still ? 0 : Math.floor(now / BEAT);
  const time = { now, still };
  lookOutside(p, mid + PLACE.window, { ...time, scarves: state.scarves });
  if (sign) {
    p.glow(mid + SIGN.x, SIGN.y, 150, 'rgba(255,122,181,.32)', 0.6);
    p.ctx.drawImage(sign.on, mid + SIGN.x - sign.w / 2, SIGN.y - sign.h / 2, sign.w, sign.h);
  }
  tree(p, mid + PLACE.tree, time);
  floor(p, view, beat);
  const count = Math.ceil((view.right - view.left) / 88);
  for (let i = -count; i <= count; i++) {
    const x = i * 47 + chance(i + 50) * 16;
    if (KEEP_CLEAR.some(([place, reach]) => Math.abs(x - PLACE[place]) < reach)) continue;
    dancer(p, mid + x, GROUND + 3, still ? i : now * 6.4 + i * 1.7, 'rgba(22,10,28,.82)', 0.95 + chance(i + 9) * 0.2);
  }
  ball(p, mid + PLACE.ball, 44, view.top, time);
  dj(p, mid + PLACE.dj, { ...time, open: mouthOf({ ...state, ...time }) });
  table(p, mid + PLACE.table, state.owner, state.letters);
  const guest = state.visitor;
  if (guest) {
    const dancing = !guest.step && !still;
    p.ctx.save();
    if (dancing) p.ctx.translate(0, -Math.abs(Math.sin(now * 6.4)) * 5);
    visitor(p, { ...guest, dir: dancing && beat % 8 > 5 ? -1 : 1, ...time });
    p.ctx.restore();
    if (state.letter > 0 && state.letter < 1) {
      const from = guest.x + 18;
      const to = mid + PLACE.table - 22;
      envelope(p, from + (to - from) * state.letter, GROUND - 64 + 18 * state.letter - Math.sin(state.letter * Math.PI) * 60, state.letter * Math.PI * 2);
    }
  }
  lights(p, mid + PLACE.ball, 44, view, time);
  if (state.confetti > 0.02 && !still) confetti(p, view, state.confetti, now);
}
