import { describe, expect, it } from 'vitest';

import {
  ALL_VOCABULARY,
  EXPECTED_COUNTS,
  TOTAL_VOCABULARY_COUNT,
  getVocabularyByLevel,
} from '@/data/vocabulary/index';
import { TOPICS } from '@/data/vocabulary/topics';
import {
  summarizeVocabulary,
  validateVocabulary,
} from '../scripts/validate-vocabulary';

describe('vocabulary dataset', () => {
  it('has exactly 200 items per level', () => {
    expect(EXPECTED_COUNTS.A1).toBe(200);
    expect(EXPECTED_COUNTS.A2).toBe(200);
    expect(EXPECTED_COUNTS.B1).toBe(200);
    expect(ALL_VOCABULARY).toHaveLength(600);
  });

  it('splits the items correctly by level', () => {
    expect(getVocabularyByLevel('A1')).toHaveLength(200);
    expect(getVocabularyByLevel('A2')).toHaveLength(200);
    expect(getVocabularyByLevel('B1')).toHaveLength(200);
  });

  it('reports the total size of the dataset', () => {
    // The badge on the sign-in screen shows this number, so it has to match
    // the dataset that is really shipped.
    expect(TOTAL_VOCABULARY_COUNT).toBe(ALL_VOCABULARY.length);
    expect(TOTAL_VOCABULARY_COUNT).toBe(600);
    expect(TOTAL_VOCABULARY_COUNT).toBe(
      Object.values(EXPECTED_COUNTS).reduce((sum, count) => sum + count, 0),
    );
  });

  it('passes the structural validation', () => {
    const issues = validateVocabulary();
    expect(issues).toEqual([]);
  });

  it('gives every item an example sentence and a Bangla translation', () => {
    const summary = summarizeVocabulary();
    expect(summary.withExample).toBe(600);
    expect(summary.withBanglaExample).toBe(600);
    expect(summary.withPronunciation).toBe(600);
  });

  it('covers all 13 topics on every level', () => {
    for (const level of ['A1', 'A2', 'B1'] as const) {
      const topics = new Set(
        getVocabularyByLevel(level).map((item) => item.topic),
      );
      expect(topics.size).toBe(TOPICS.length);
    }
  });

  it('gives every noun an article and requires it', () => {
    for (const item of ALL_VOCABULARY) {
      if (item.partOfSpeech === 'noun') {
        expect(item.article).toBeDefined();
        expect(item.requireArticle).toBe(true);
      }
    }
  });

  it('never repeats a Bangla word inside one level', () => {
    for (const level of ['A1', 'A2', 'B1'] as const) {
      const words = getVocabularyByLevel(level).map((item) => item.bangla);
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('never repeats a German word inside one level', () => {
    for (const level of ['A1', 'A2', 'B1'] as const) {
      const words = getVocabularyByLevel(level).map((item) =>
        item.german.trim().toLowerCase(),
      );
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('gives every item a pronunciation guide', () => {
    for (const item of ALL_VOCABULARY) {
      expect(item.pronunciation).toBeTruthy();
    }
  });
});

describe('validateVocabulary', () => {
  it('reports a missing article on a noun', () => {
    const issues = validateVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        partOfSpeech: 'noun',
        requireArticle: false,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    expect(issues.some((issue) => issue.message.includes('article'))).toBe(true);
  });

  it('reports an unknown topic', () => {
    const issues = validateVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        partOfSpeech: 'noun',
        article: 'das',
        requireArticle: true,
        level: 'A1',
        topic: 'Made Up Topic',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    expect(issues.some((issue) => issue.message.includes('Unknown topic'))).toBe(
      true,
    );
  });

  it('reports a duplicated Bangla word inside one level', () => {
    const base = {
      german: 'Wasser',
      partOfSpeech: 'noun' as const,
      article: 'das' as const,
      requireArticle: true,
      level: 'A1' as const,
      topic: 'Food & Drinks',
      pronunciation: 'VA-ser',
      exampleSentence: 'Das Wasser ist klar.',
      exampleBangla: 'পানি পরিষ্কার।',
    };

    const issues = validateVocabulary([
      { ...base, bangla: 'পানি' },
      { ...base, bangla: 'পানি' },
    ]);

    expect(
      issues.some((issue) => issue.message.includes('appears twice')),
    ).toBe(true);
  });
});
