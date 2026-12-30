// Real randomness, thrown the same way in Node and in a browser.

const throwDice = (words) => crypto.getRandomValues(new Uint32Array(words));

/** A whole number from 0 up to, but not including, `n`. */
export function roll(n) {
  const [high, low] = throwDice(2);
  return ((high % 2 ** 21) * 2 ** 32 + low) % n;
}

export const oneOf = (list) => list[roll(list.length)];

/** `bytes` random bytes, written with the digits 0 to f. */
export const hex = (bytes) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('');
