import { describe, expect, it } from 'vitest';

import { levenshtein, normalizeAnswer, similarity } from '@/lib/validation/normalize';

/**
 * The normalization rules are the foundation of the answer validator, so
 * they get their own focused suite.
 */
describe('normalizeAnswer', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeAnswer('  Wasser  ')).toBe('wasser');
  });

  it('is case-insensitive', () => {
    expect(normalizeAnswer('WASSER')).toBe('wasser');
    expect(normalizeAnswer('Wasser')).toBe(normalizeAnswer('wASSER'));
  });

  it('collapses internal whitespace', () => {
    expect(normalizeAnswer('der   Wasser')).toBe('der wasser');
  });

  it('removes surrounding punctuation', () => {
    expect(normalizeAnswer('wasser.')).toBe('wasser');
    expect(normalizeAnswer('"wasser"')).toBe('wasser');
    expect(normalizeAnswer('(der wasser)')).toBe('der wasser');
  });

  it('normalizes Unicode to NFC', () => {
    // "u" + combining diaeresis must equal the precomposed "ü".
    const decomposed = 'fu\u0308nf';
    expect(normalizeAnswer(decomposed)).toBe(normalizeAnswer('fünf'));
  });

  it('preserves umlauts and ß', () => {
    expect(normalizeAnswer('Mädchen')).toBe('mädchen');
    expect(normalizeAnswer('Straße')).toBe('straße');
    expect(normalizeAnswer('Größe')).toBe('größe');
  });

  it('never strips umlauts into plain vowels', () => {
    // "Schüler" must stay distinct from the umlaut-free spelling.
    expect(normalizeAnswer('Schüler')).not.toBe(normalizeAnswer('Schuler'));
    expect(normalizeAnswer('Müller')).not.toBe(normalizeAnswer('Muller'));
  });

  it('returns an empty string for empty input', () => {
    expect(normalizeAnswer('')).toBe('');
    expect(normalizeAnswer('   ')).toBe('');
  });
});

describe('levenshtein', () => {
  it('is zero for identical strings', () => {
    expect(levenshtein('wasser', 'wasser')).toBe(0);
  });

  it('counts single edits', () => {
    expect(levenshtein('wasser', 'wasset')).toBe(1);
    expect(levenshtein('wase', 'wasser')).toBe(2);
  });

  it('handles empty strings', () => {
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('abc', '')).toBe(3);
  });
});

describe('similarity', () => {
  it('is 1 for identical strings', () => {
    expect(similarity('Wasser', 'wasser')).toBe(1);
  });

  it('is 0 when one side is empty', () => {
    expect(similarity('', 'wasser')).toBe(0);
  });

  it('ranks near misses above unrelated words', () => {
    const near = similarity('wasa', 'wasser');
    const far = similarity('banane', 'wasser');
    expect(near).toBeGreaterThan(far);
  });
});
