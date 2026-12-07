import { describe, expect, it } from 'vitest';

import {
  buildAcceptedForms,
  isAcceptedAnswer,
  validateAnswer,
  type ValidatableItem,
} from '@/lib/validation/germanAnswer';

/** A noun whose article must be spoken. */
const WATER: ValidatableItem = {
  german: 'Wasser',
  article: 'die',
  alternatives: [],
  partOfSpeech: 'noun',
  requireArticle: true,
};

/** A noun where the bare word is also accepted. */
const RELAXED_WATER: ValidatableItem = {
  ...WATER,
  requireArticle: false,
};

/** A verb — no article applies. */
const ESSEN: ValidatableItem = {
  german: 'essen',
  alternatives: [],
  partOfSpeech: 'verb',
  requireArticle: false,
};

/** A noun with an additional accepted translation. */
const BAHNHOF: ValidatableItem = {
  german: 'Bahnhof',
  article: 'der',
  alternatives: ['Bahnhofs'],
  partOfSpeech: 'noun',
  requireArticle: true,
};

describe('buildAcceptedForms', () => {
  it('requires the article when the word requires it', () => {
    const forms = buildAcceptedForms(WATER);
    expect(forms).toContain('die Wasser');
    expect(forms).not.toContain('Wasser');
  });

  it('accepts both forms when the article is optional', () => {
    const forms = buildAcceptedForms(RELAXED_WATER);
    expect(forms).toContain('die Wasser');
    expect(forms).toContain('Wasser');
  });

  it('does not add an article to non-nouns', () => {
    const forms = buildAcceptedForms(ESSEN);
    expect(forms).toEqual(['essen']);
  });

  it('includes every configured alternative', () => {
    const forms = buildAcceptedForms(BAHNHOF);
    expect(forms).toContain('der Bahnhof');
    expect(forms).toContain('der Bahnhofs');
  });

  it('honours an explicit requireArticle override', () => {
    const forms = buildAcceptedForms(WATER, { requireArticle: false });
    expect(forms).toContain('Wasser');
  });
});

describe('validateAnswer', () => {
  it('accepts a trimmed uppercase answer', () => {
    expect(validateAnswer('WASSER  ', RELAXED_WATER).verdict).toBe('correct');
  });

  it('accepts an answer with trailing punctuation', () => {
    expect(validateAnswer('wasser.', RELAXED_WATER).verdict).toBe('correct');
  });

  it('accepts the article when it is required', () => {
    const result = validateAnswer('die wasser', WATER);
    expect(result.verdict).toBe('correct');
    expect(result.articleMatched).toBe(true);
  });

  it('rejects the bare noun when the article is required', () => {
    expect(validateAnswer('Wasser', WATER).verdict).not.toBe('correct');
  });

  it('accepts the bare noun when the article is optional', () => {
    expect(validateAnswer('Wasser', RELAXED_WATER).verdict).toBe('correct');
  });

  it('accepts any configured alternative', () => {
    expect(validateAnswer('der Bahnhofs', BAHNHOF).verdict).toBe('correct');
  });

  it('rejects a clearly wrong answer', () => {
    const result = validateAnswer('banane', WATER);
    expect(result.verdict).toBe('incorrect');
    expect(result.similarity).toBeLessThan(0.72);
  });

  it('flags a near miss as low confidence instead of wrong', () => {
    // "Wase" is two edits away from "Wasser" — within the 0.34 distance
    // ratio, so it is treated as a likely recognition slip.
    const result = validateAnswer('Wase', RELAXED_WATER);
    expect(result.verdict).toBe('low_confidence');
  });

  it('treats a clearly different word as incorrect', () => {
    // "Wasa" is three edits away — too far to be a recognition slip.
    expect(validateAnswer('Wasa', RELAXED_WATER).verdict).toBe('incorrect');
  });

  it('treats an omitted article as a near miss, not a wrong answer', () => {
    // The learner said the right word but forgot the article.
    const result = validateAnswer('Wasser', WATER);
    expect(result.verdict).toBe('low_confidence');
  });

  it('reports low confidence as incorrect when the option is disabled', () => {
    const result = validateAnswer('wasa', WATER, { allowLowConfidence: false });
    expect(result.verdict).toBe('incorrect');
  });

  it('reports an empty transcript as no speech', () => {
    expect(validateAnswer('', WATER).verdict).toBe('no_speech');
    expect(validateAnswer('   ', WATER).verdict).toBe('no_speech');
  });

  it('handles umlauts and ß correctly', () => {
    const strasse: ValidatableItem = {
      german: 'Straße',
      alternatives: [],
      partOfSpeech: 'noun',
      requireArticle: false,
    };
    expect(validateAnswer('Straße', strasse).verdict).toBe('correct');
    expect(validateAnswer('strasse', strasse).verdict).not.toBe('correct');
  });

  it('does not confuse words that differ only by an umlaut', () => {
    const mutter: ValidatableItem = {
      german: 'Mutter',
      alternatives: [],
      partOfSpeech: 'noun',
      requireArticle: false,
    };
    const morgen: ValidatableItem = {
      german: 'Morgen',
      alternatives: [],
      partOfSpeech: 'noun',
      requireArticle: false,
    };

    // "Mutter" must not be accepted for "Morgen" and vice versa.
    expect(validateAnswer('Mutter', morgen).verdict).not.toBe('correct');
    expect(validateAnswer('Morgen', mutter).verdict).not.toBe('correct');
  });

  it('normalizes Unicode before comparing', () => {
    const fuenf: ValidatableItem = {
      german: 'fünf',
      alternatives: [],
      partOfSpeech: 'number',
      requireArticle: false,
    };
    expect(validateAnswer('fu\u0308nf', fuenf).verdict).toBe('correct');
  });

  it('exposes the accepted forms it considered', () => {
    const result = validateAnswer('wasser', WATER);
    expect(result.acceptedForms).toContain('die Wasser');
  });

  it('uses the distance ratio to decide what counts as a near miss', () => {
    // "Wase" / "Wasser": distance 2, length 6 → ratio 0.33 ≤ 0.34.
    expect(validateAnswer('Wase', RELAXED_WATER).verdict).toBe('low_confidence');

    // "Wasa" / "Wasser": distance 3, length 6 → ratio 0.5 > 0.34.
    expect(validateAnswer('Wasa', RELAXED_WATER).verdict).toBe('incorrect');
  });
});

describe('isAcceptedAnswer', () => {
  it('only reports exact matches', () => {
    expect(isAcceptedAnswer('die wasser', WATER)).toBe(true);
    expect(isAcceptedAnswer('wasa', WATER)).toBe(false);
  });
});
