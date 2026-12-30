// Everything strangers write goes through here before it is stored, shown or told to him.

/** One line, no control characters, not too long. */
export function tidy(text, max = 120) {
  const line = String(text ?? '')
    .replace(/[\p{C}\p{Z}\s]+/gu, ' ')
    .trim();
  const letters = [...line];
  return letters.length > max ? `${letters.slice(0, max - 1).join('').trimEnd()}…` : line;
}

/** Fit to come out of a snowman: plain words, no links, no markup. Null when nothing useful is left. */
export function spoken(text, max) {
  const plain = tidy(text, 1000)
    .replace(/[`*_<>#|{}[\]\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain || /https?:|www\.|\b[\w.-]+@[\w-]+\.\w/i.test(plain)) return null;
  if ([...plain].length <= max) return plain;
  const cut = [...plain].slice(0, max).join('');
  const end = Math.max(...['. ', '! ', '? '].map((stop) => cut.lastIndexOf(stop)));
  return end > max / 3 ? cut.slice(0, end + 1) : tidy(plain, max);
}
