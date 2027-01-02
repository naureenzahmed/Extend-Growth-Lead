// Titles are in title case on every page. Titles written in the code are already typed that way, and titleCase is for the ones put together
// from other words. It leaves tags, names, and words that already have a capital as they are.
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'over', 'per', 'so', 'than', 'the', 'to', 'vs', 'with']);
const capital = (word) => (/[A-Z]/.test(word) ? word : word.replace(/(^|-)([a-z])/g, (_, before, letter) => before + letter.toUpperCase()));

export function titleCase(html) {
  const parts = String(html).split(/(<[^>]*>|&#?\w+;|\s+)/);
  const words = parts.map((p, i) => (i % 2 === 0 && /[A-Za-z]/.test(p) ? i : -1)).filter((i) => i >= 0);
  let opens = true; // at the start, and after a colon or an opening bracket
  words.forEach((i, n) => {
    const [, before, word, after] = parts[i].match(/^([^A-Za-z]*)(.*?)([^A-Za-z]*)$/s);
    // A word with a number or a dot in it, such as 90d or extend.ai, stays as it is.
    if (!/[\d.]/.test(word) && !/\d$/.test(before) && (opens || before.includes('(') || n === words.length - 1 || after.includes(':') || !SMALL.has(word))) parts[i] = before + capital(word) + after;
    opens = after.includes(':');
  });
  return parts.join('');
}
