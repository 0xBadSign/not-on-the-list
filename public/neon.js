// The typeface of the house: letters bent from one glass tube. Used for the sign above the door and for every
// heading, so the page needs no font file. Capital height is 10 units, a stroke starts and ends round.

/** letter → [width, path] */
const GLYPHS = {
  A: [6, 'M0 10V3a3 3 0 0 1 6 0V10M0 6.2H6'],
  B: [5.8, 'M0 0H3a2.4 2.4 0 0 1 0 4.8H0M3 4.8H3.2a2.6 2.6 0 0 1 0 5.2H0V0'],
  C: [5.8, 'M5.8 2.5A2.9 2.9 0 0 0 0 2.9V7.1a2.9 2.9 0 0 0 5.8 .4'],
  D: [6, 'M0 0H2.6A3.4 3.4 0 0 1 6 3.4V6.6A3.4 3.4 0 0 1 2.6 10H0Z'],
  E: [4.8, 'M4.8 0H0V10H4.8M0 5H4'],
  F: [4.8, 'M4.8 0H0V10M0 5H4'],
  G: [6, 'M5.9 2.4A3 3 0 0 0 0 3V7a3 3 0 0 0 6 0V5.4H3.5'],
  H: [6, 'M0 0V10M6 0V10M0 5H6'],
  I: [0, 'M0 0V10'],
  J: [4.4, 'M4.4 0V7.7a2.2 2.3 0 0 1 -4.4 0'],
  K: [5.6, 'M0 0V10M5.3 0L0 5.9M1.9 3.8L5.6 10'],
  L: [4.6, 'M0 0V10H4.6'],
  M: [7, 'M0 10V0L3.5 5.6L7 0V10'],
  N: [6, 'M0 10V0L6 10V0'],
  O: [6, 'M0 3a3 3 0 0 1 6 0V7a3 3 0 0 1 -6 0Z'],
  P: [5.6, 'M0 10V0H2.9a2.75 2.75 0 0 1 0 5.5H0'],
  Q: [6, 'M0 3a3 3 0 0 1 6 0V7a3 3 0 0 1 -6 0ZM3.8 7.5L6.4 10.4'],
  R: [5.6, 'M0 10V0H2.9a2.75 2.75 0 0 1 0 5.5H0M2.8 5.5L5.6 10'],
  S: [5.6, 'M5.5 2.2A2.5 2.3 0 0 0 3 0H2.5a2.5 2.5 0 0 0 0 5H3.1a2.5 2.5 0 0 1 0 5H2.6A2.5 2.3 0 0 1 .1 7.8'],
  T: [5.8, 'M0 0H5.8M2.9 0V10'],
  U: [6, 'M0 0V7a3 3 0 0 0 6 0V0'],
  V: [6, 'M0 0L3 10L6 0'],
  W: [8.4, 'M0 0L2.1 10L4.2 3L6.3 10L8.4 0'],
  X: [5.8, 'M0 0L5.8 10M5.8 0L0 10'],
  Y: [6, 'M0 0L3 5L6 0M3 5V10'],
  Z: [5.6, 'M0 0H5.6L0 10H5.6'],
  0: [6, 'M0 3a3 3 0 0 1 6 0V7a3 3 0 0 1 -6 0Z'],
  1: [2, 'M0 1.8L2 0V10'],
  2: [5.4, 'M0 2.7A2.7 2.7 0 0 1 5.4 2.7C5.4 5.2 0 7.4 0 10H5.4'],
  3: [5.4, 'M.2 1.9A2.6 2.4 0 0 1 2.8 0a2.4 2.4 0 0 1 0 4.8H2.2M2.8 4.8a2.6 2.6 0 0 1 0 5.2A2.7 2.4 0 0 1 0 7.9'],
  4: [5.8, 'M4.3 10V0L0 7H5.8'],
  5: [5.4, 'M5 0H.7L.3 4.6A3.6 3.6 0 0 1 2.6 3.8a2.8 3.1 0 0 1 0 6.2A2.7 2.5 0 0 1 0 8'],
  6: [5.6, 'M4.7 0C2 1.2 0 3.8 0 7.1A2.8 2.9 0 1 0 2.8 4.2A2.8 2.9 0 0 0 0 7.1'],
  7: [5.2, 'M0 0H5.2L1.8 10'],
  8: [5.4, 'M2.7 4.7A2.35 2.35 0 0 1 2.7 0A2.35 2.35 0 0 1 2.7 4.7A2.65 2.65 0 0 0 2.7 10A2.65 2.65 0 0 0 2.7 4.7'],
  9: [5.6, 'M.9 10C3.6 8.8 5.6 6.2 5.6 2.9A2.8 2.9 0 1 0 2.8 5.8A2.8 2.9 0 0 0 5.6 2.9'],
  '-': [2.6, 'M0 5.4H2.6'],
  '.': [0, 'M0 9.9V10'],
  ',': [0.6, 'M.6 9.6L0 11.4'],
  '!': [0, 'M0 0V6.8M0 9.9V10'],
  '?': [5.2, 'M0 2.6A2.6 2.6 0 0 1 5.2 2.6C5.2 4.8 2.6 4.6 2.6 7M2.6 9.9V10'],
  "'": [0, 'M0 0V2'],
};
const GAP = 2.5;
const SPACE = 3.2;

/** @returns {{width: number, letters: {char: string, x: number, path: string}[]}} */
export function layout(text) {
  const letters = [];
  let x = 0;
  for (const char of text.toUpperCase()) {
    if (char === ' ') x += SPACE;
    const glyph = GLYPHS[char];
    if (!glyph) continue;
    letters.push({ char, x, path: glyph[1] });
    x += glyph[0] + GAP;
  }
  return { width: Math.max(0, x - GAP), letters };
}

const PLAIN = { ı: 'i', ß: 'ss', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE' };

/** What a sign says for somebody: 0xBadSign → BAD SIGN. Tubes know no accents: Zoë → ZOE. */
export const signFor = (name) =>
  name
    .replace(/[ıßøØłŁđĐæÆœŒ]/g, (letter) => PLAIN[letter])
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/^0x(?=[a-z])/i, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/[-_\s]+/g, ' ')
    .toUpperCase()
    .slice(0, 18)
    .trim();

/** A heading: tubes for the eyes, plain text for everybody else. */
export function bend(element, weight = 1.5) {
  const text = element.textContent.trim();
  const { width, letters } = layout(text);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${-weight} ${-weight} ${width + weight * 2} ${10 + weight * 2}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('tube');
  for (const { x, path } of letters) {
    const tube = document.createElementNS(svg.namespaceURI, 'path');
    tube.setAttribute('d', path);
    tube.setAttribute('transform', `translate(${x})`);
    tube.setAttribute('stroke-width', weight);
    svg.append(tube);
  }
  const words = document.createElement('span');
  words.className = 'for-ears';
  words.textContent = text;
  element.replaceChildren(svg, words);
}
