// The receipt: what he wanted, what the rules said, what he checked, what it cost and what he will remember.

import { forHowLong } from './brain/lines.js';
import { REASONS, RULES, overruled } from './brain/rulebook.js';
import { h, svg } from './dom.js';
import { layout } from './neon.js';

export const STAMPS = { in: 'Let in', message: 'Noted', out: 'Not on the list' };
const WANTED = { in: 'let you in', message: 'take a message', out: 'send you away' };
const BRAINS = {
  'claude-opus-5-6': 'Claude Opus 5.6',
  'claude-sonnet-5-6': 'Claude Sonnet 5.6',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'by heart': 'nobody, he knew it by heart',
  'the list': 'nobody, you were on the list',
};

export function numberAndDate({ no, at }) {
  const when = new Date(at);
  const [day, time] = [when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })];
  return `No. ${String(no).padStart(4, '0')} · ${day}, ${time}`;
}

/** What is on it, in groups of [name, value]. The page and the picture (postcard.js) print the same. */
export function entries({ verdict, wish, reason, nickname, nap, said, by, proved }) {
  const filled = (rows) => rows.filter(([, value]) => value);
  return [
    filled([
      ['He calls you', nickname],
      ['Proven to be', proved && `${proved} on GitHub`],
      ['You woke him after', nap >= 60_000 && forHowLong(nap)],
      ['Lines you needed', `${said} of 3`],
      ['Why you came', REASONS[reason]?.replace(/\.$/, '')],
    ]),
    [
      ['He wanted to', wish ? WANTED[wish] : by === 'the list' ? 'ask you things' : 'make up his mind'],
      ['The rules said', WANTED[verdict]],
    ],
  ];
}

export const costs = ({ by, cost }) => [
  ['Thought by', BRAINS[by] ?? by],
  ['That cost', cost ? `$${cost.toFixed(4)}` : 'nothing'],
];

function stamp(verdict) {
  const words = STAMPS[verdict];
  const { width, letters } = layout(words);
  return svg(
    'svg',
    { viewBox: `-6 -6 ${width + 12} 22`, class: `stamp ${verdict}`, role: 'img', 'aria-label': words },
    svg('rect', { x: -4.8, y: -4.8, width: width + 9.6, height: 19.6, rx: 3 }),
    ...letters.map(({ x, path }) => svg('path', { d: path, transform: `translate(${x})` })),
  );
}

/** Not a real code. The pattern is made from the number of the receipt. */
function bars(no) {
  const lines = [];
  let seed = no * 7919 + 17;
  for (let x = 0; x < 200; ) {
    seed = (seed * 48271) % 2147483647;
    const width = 1 + (seed % 3);
    lines.push(svg('rect', { x, y: 0, width, height: 26 }));
    x += width + 1 + ((seed >> 5) % 3);
  }
  return svg('svg', { viewBox: '0 0 200 26', class: 'bars', 'aria-hidden': 'true', preserveAspectRatio: 'none' }, ...lines);
}

const table = (rows) => h('dl', {}, ...rows.map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value))));

const KEEPS = {
  out: 'Your words are gone. He keeps your face and this name for 30 days.',
  heard: 'What you said goes to the owner. He keeps your face and this name for 30 days.',
  understudy: 'This is the understudy. Nothing you said left your browser.',
};

export function printReceipt(receipt, { sign, understudy }) {
  const { no, verdict, rule, because, note, looks, told } = receipt;
  return h(
    'article',
    { class: 'receipt', 'aria-label': `Receipt number ${no}` },
    h('header', {}, h('strong', {}, sign), h('span', {}, 'Door receipt'), h('span', {}, numberAndDate(receipt))),
    stamp(verdict),
    ...entries(receipt).map(table),
    h('p', { class: overruled(receipt) ? 'ruling overruled' : 'ruling' }, h('b', {}, `Rule ${rule}. `), RULES[rule - 1], h('br'), h('i', {}, because)),
    looks.length > 0 && h('div', { class: 'looks' }, h('b', {}, 'He looked it up on GitHub'), h('ul', {}, ...looks.map((look) => h('li', {}, look)))),
    table(costs(receipt)),
    note && h('p', { class: 'note-to-self' }, 'His note about you: ', h('q', {}, note)),
    told && h('details', {}, h('summary', {}, 'What he was told'), h('pre', {}, told)),
    h('p', { class: 'keeps' }, KEEPS[understudy ? 'understudy' : verdict === 'out' ? 'out' : 'heard']),
    bars(no),
  );
}
