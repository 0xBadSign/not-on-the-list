// A picture of the evening, for everybody who wants to show that a snowman sent them away.
// It is drawn in the visitor's own browser and goes nowhere unless they send it somewhere.

import { RULES } from './brain/rulebook.js';
import { GROUND, GUS, neonSign, night, pencil, street } from './drawings.js';
import { layout } from './neon.js';
import { STAMPS, costs, entries, numberAndDate } from './receipt.js';

const WIDTH = 1600;
const HEIGHT = 900;
const SCALE = HEIGHT / 400; // the street is 400 units high, see scene.js
const LEFT = 150;
const VISITOR = 258;
const COLORS = { in: '#22734f', message: '#2a5ba6', out: '#b3283f' };
const TEXT = 'system-ui, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace';

/** Breaks a text into rows that fit, at most `most` of them. */
function wrap(ctx, text, width, most = 9) {
  const rows = [''];
  for (const word of text.split(' ')) {
    const longer = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
    if (ctx.measureText(longer).width <= width || !rows.at(-1)) rows[rows.length - 1] = longer;
    else if (rows.length < most) rows.push(word);
    else {
      rows[rows.length - 1] += '…';
      break;
    }
  }
  return rows;
}

function bubble(ctx, { text, font, size, fill, left, bottom, top, width, most, tail }) {
  ctx.font = `${font} ${size}px ${TEXT}`;
  const rows = wrap(ctx, text, width - 56, most);
  const w = Math.max(...rows.map((row) => ctx.measureText(row).width)) + 56;
  const h = rows.length * size * 1.28 + 38;
  const y = top ?? bottom - h;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(left, y, w, h, 26);
  ctx.fill();
  ctx.beginPath();
  tail(left, y, w, h);
  ctx.fill();
  ctx.fillStyle = '#1c1a2b';
  ctx.textBaseline = 'middle';
  rows.forEach((row, i) => ctx.fillText(row, left + 28, y + 19 + (i + 0.5) * size * 1.28));
  return y + h;
}

const PAPER = 384;

/** Everything that is printed on the receipt. Returns where the paper can be torn off. */
function print(ctx, receipt, sign) {
  const w = PAPER;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#2a2833';
  let y = 56;
  const centered = (text, font) => {
    ctx.font = `${font} ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, y);
    ctx.textAlign = 'left';
  };
  centered(sign.split('').join('\u200a'), '700 32px');
  y += 32;
  centered('Door receipt', '400 18px');
  y += 26;
  centered(numberAndDate(receipt), '400 18px');

  // the stamp
  const { width, letters } = layout(STAMPS[receipt.verdict]);
  const size = Math.min(3.9, (w - 96) / width);
  ctx.save();
  ctx.translate(w / 2, y + 74);
  ctx.rotate(-0.11);
  ctx.scale(size, size);
  ctx.translate(-width / 2, -5);
  ctx.strokeStyle = COLORS[receipt.verdict];
  ctx.lineWidth = 1.75;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-5, -5, width + 10, 20, 3);
  ctx.stroke();
  for (const { x, path } of letters) {
    ctx.translate(x, 0);
    ctx.stroke(new Path2D(path));
    ctx.translate(-x, 0);
  }
  ctx.restore();
  y += 160;

  const dashes = () => {
    ctx.strokeStyle = '#b9b4a4';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(w - 28, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 32;
  };
  const table = (rows) => {
    dashes();
    for (const [name, value] of rows) {
      ctx.font = `400 18px ${MONO}`;
      ctx.fillStyle = '#6a6673';
      ctx.fillText(name, 28, y);
      const room = w - 56 - ctx.measureText(name).width - 14;
      ctx.font = `600 18px ${MONO}`;
      ctx.fillStyle = '#2a2833';
      ctx.textAlign = 'right';
      for (const row of wrap(ctx, value, room, 3)) {
        ctx.fillText(row, w - 28, y);
        y += 25;
      }
      ctx.textAlign = 'left';
      y += 2;
    }
    y -= 6;
  };
  const words = (text, most) => {
    dashes();
    ctx.font = `400 18px ${MONO}`;
    for (const row of wrap(ctx, text, w - 56, most)) {
      ctx.fillText(row, 28, y);
      y += 25;
    }
    y -= 6;
  };
  const [visit, ruling] = entries(receipt);
  table(visit);
  table(ruling);
  words(`Rule ${receipt.rule}. ${RULES[receipt.rule - 1]}`, 4);
  table(costs(receipt));
  if (receipt.note) words(`“${receipt.note}”`, 5);
  return y + 18;
}

function paper(ctx, receipt, sign) {
  const end = Math.min(HEIGHT, print(document.createElement('canvas').getContext('2d'), receipt, sign));
  ctx.save();
  ctx.translate(1168, 44);
  ctx.rotate(0.045);
  ctx.shadowColor = 'rgba(10,10,30,.55)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(PAPER, 0);
  for (let i = 0; i <= 24; i++) ctx.lineTo(PAPER - (i * PAPER) / 24, end + (i % 2 ? 10 : 0));
  ctx.fill();
  ctx.shadowColor = 'transparent';
  print(ctx, receipt, sign);
  ctx.restore();
}

/**
 * @param {object} evening
 * @param {object} evening.receipt
 * @param {string} evening.sign what the neon sign says
 * @param {string} evening.you the last thing the visitor said
 * @param {string} evening.him what he answered
 * @param {number} evening.seed how the visitor looks
 * @param {string} evening.address where to try it
 * @returns {Promise<Blob>}
 */
export function postcard({ receipt, sign, you, him, seed, scarves, address }) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const place = (x, y) => [(x - LEFT) * SCALE, y * SCALE];

  const view = { left: LEFT, right: LEFT + WIDTH / SCALE, top: 0 };
  ctx.setTransform(SCALE, 0, 0, SCALE, -LEFT * SCALE, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  const p = pencil(ctx);
  street(p, view);
  const arm = { in: 'wave', message: 'rest', out: 'stop' }[receipt.verdict];
  const visitor = { x: VISITOR, dir: 1, step: 0, knocking: false, seed, prop: receipt.reason, propped: 1 };
  const state = { asleep: 0, depth: 1, shake: 0, talk: true, read: 0, write: 0, bare: 0, arm, open: receipt.verdict === 'in' ? 1 : 0, scarves, visitor };
  night(p, view, neonSign(sign, SCALE), state, { now: 5, still: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // first the visitor, high up with a long tail, then him: that is the order in which it was said
  const [headX, headY] = place(VISITOR + 2, GROUND - 124);
  const end = bubble(ctx, {
    text: you,
    font: '500',
    size: 27,
    fill: '#dcebff',
    left: 48,
    top: 40,
    width: 640,
    most: 2,
    tail(left, y, w, h) {
      ctx.moveTo(96, y + h - 2);
      ctx.quadraticCurveTo(98, headY - 90, headX - 26, headY);
      ctx.quadraticCurveTo(124, headY - 110, 128, y + h - 2);
    },
  });
  const [mouthX, mouthY] = place(GUS.x - 8, GROUND - 172);
  bubble(ctx, {
    text: him,
    font: '650',
    size: him.length > 90 ? 33 : 38,
    fill: '#fff',
    left: 150,
    top: end + 16,
    width: 560,
    most: 6,
    tail(left, y, w, h) {
      ctx.moveTo(mouthX - 40, y + h - 2);
      ctx.lineTo(mouthX, Math.max(mouthY, y + h + 14));
      ctx.lineTo(mouthX - 4, y + h - 2);
    },
  });
  paper(ctx, receipt, sign);
  ctx.font = `600 25px ${TEXT}`;
  ctx.fillStyle = '#4f5a76';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(address, 48, HEIGHT - 34);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
