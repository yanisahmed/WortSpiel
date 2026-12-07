/**
 * Text normalization shared by the German answer validator.
 *
 * The rules are deliberately conservative: umlauts and `ß` are preserved so
 * that words differing only by an umlaut (`Mutter` vs `Mutter` pairs such as
 * `müssen` / `mussen`) never collide.
 */

/** Characters that commonly wrap a spoken or typed answer. */
const SURROUNDING_PUNCTUATION = /^[\s"'“”‘’`´.,;:!?()[\]{}<>«»„“‚…–—\-–_/\\|]+|[\s"'“”‘’`´.,;:!?()[\]{}<>«»„“‚…–—\-–_/\\|]+$/g;

/** Internal whitespace runs (including non-breaking spaces) collapse to one space. */
const WHITESPACE_RUN = new RegExp('[\\s\\u00a0]+', 'g');

/**
 * Normalize a transcript or expected answer for comparison.
 *
 * Steps: trim → NFC Unicode normalization → collapse internal whitespace →
 * strip surrounding punctuation → lowercase.
 */
export function normalizeAnswer(input: string): string {
  if (!input) {
    return '';
  }

  return input
    .normalize('NFC')
    .replace(WHITESPACE_RUN, ' ')
    .replace(SURROUNDING_PUNCTUATION, '')
    .trim()
    .toLowerCase();
}

/**
 * Levenshtein distance between two normalized strings.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  if (a.length === 0) {
    return b.length;
  }
  if (b.length === 0) {
    return a.length;
  }

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = new Array<number>(b.length + 1);
    current[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1, // insertion
        (previous[j] ?? 0) + 1, // deletion
        (previous[j - 1] ?? 0) + substitutionCost, // substitution
      );
    }

    previous = current;
  }

  return previous[b.length] ?? 0;
}

/**
 * Normalized similarity between two strings, in the range 0–1.
 *
 * 1 means identical, 0 means nothing in common.
 */
export function similarity(a: string, b: string): number {
  const left = normalizeAnswer(a);
  const right = normalizeAnswer(b);

  if (left.length === 0 && right.length === 0) {
    return 1;
  }
  if (left.length === 0 || right.length === 0) {
    return 0;
  }

  const distance = levenshtein(left, right);
  const longest = Math.max(left.length, right.length);

  return Math.max(0, 1 - distance / longest);
}
