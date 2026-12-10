import { describe, expect, it } from 'vitest';

import {
  applyAnswerToStats,
  buildQueue,
  createStats,
  gradeAnswer,
  resolveLessonSize,
  DEFAULT_LESSON_SIZE,
  MAX_LESSON_SIZE,
} from '@/lib/session/engine';
import type { VocabularyItem } from '@/lib/types/vocabulary';

/** Build a vocabulary item for testing. */
function makeItem(overrides: Partial<VocabularyItem> = {}): VocabularyItem {
  return {
    id: overrides.id ?? 'word-1',
    bangla: 'পানি',
    german: 'Wasser',
    article: 'das',
    alternatives: [],
    partOfSpeech: 'noun',
    requireArticle: true,
    level: 'A1',
    topic: 'Food & Drinks',
    tags: [],
    active: true,
    ...overrides,
  };
}

describe('gradeAnswer', () => {
  it('marks an exact answer as correct', () => {
    const result = gradeAnswer('das Wasser', makeItem());
    expect(result.verdict).toBe('correct');
  });

  it('uses a recognition alternative when the first candidate fails', () => {
    const result = gradeAnswer('Wasa', makeItem(), ['das Wasser']);
    expect(result.verdict).toBe('correct');
  });

  it('marks a wrong answer as incorrect', () => {
    const result = gradeAnswer('Banane', makeItem());
    expect(result.verdict).toBe('incorrect');
  });

  it('marks a close miss as low confidence', () => {
    // "essn" is one edit away from the verb "essen".
    const result = gradeAnswer(
      'essn',
      makeItem({
        german: 'essen',
        article: undefined,
        partOfSpeech: 'verb',
        requireArticle: false,
      }),
    );
    expect(result.verdict).toBe('low_confidence');
  });

  it('marks an empty transcript as no speech', () => {
    expect(gradeAnswer('', makeItem()).verdict).toBe('no_speech');
  });

  it('keeps the closest candidate when none matches', () => {
    const result = gradeAnswer('Bananen', makeItem(), ['Banane']);
    expect(result.verdict).toBe('incorrect');
    expect(result.similarity).toBeGreaterThan(0);
  });
});

describe('buildQueue', () => {
  it('indexes the cards in order', () => {
    const queue = buildQueue([
      makeItem({ id: 'a' }),
      makeItem({ id: 'b' }),
    ]);
    expect(queue).toEqual([
      { vocabularyId: 'a', index: 0 },
      { vocabularyId: 'b', index: 1 },
    ]);
  });
});

describe('applyAnswerToStats', () => {
  it('counts a correct answer', () => {
    const stats = applyAnswerToStats(createStats(20), 'a', 'correct', true);
    expect(stats.correctCount).toBe(1);
    expect(stats.incorrectCount).toBe(0);
    expect(stats.accuracy).toBe(1);
    expect(stats.newWords).toEqual(['a']);
  });

  it('counts an incorrect answer and records the mistake', () => {
    const stats = applyAnswerToStats(createStats(20), 'a', 'incorrect', false);
    expect(stats.correctCount).toBe(0);
    expect(stats.incorrectCount).toBe(1);
    expect(stats.accuracy).toBe(0);
    expect(stats.mistakes).toEqual(['a']);
  });

  it('treats low confidence as incorrect', () => {
    const stats = applyAnswerToStats(createStats(20), 'a', 'low_confidence', false);
    expect(stats.incorrectCount).toBe(1);
    expect(stats.correctCount).toBe(0);
  });

  it('does not record a mistake twice', () => {
    let stats = applyAnswerToStats(createStats(20), 'a', 'incorrect', false);
    stats = applyAnswerToStats(stats, 'a', 'incorrect', false);
    expect(stats.mistakes).toEqual(['a']);
    expect(stats.incorrectCount).toBe(2);
  });

  it('computes accuracy over the attempts', () => {
    let stats = createStats(20);
    stats = applyAnswerToStats(stats, 'a', 'correct', true);
    stats = applyAnswerToStats(stats, 'b', 'incorrect', true);
    stats = applyAnswerToStats(stats, 'c', 'correct', true);
    expect(stats.accuracy).toBeCloseTo(2 / 3);
  });

  it('does not add the same word to the new-words list twice', () => {
    let stats = applyAnswerToStats(createStats(20), 'a', 'correct', true);
    stats = applyAnswerToStats(stats, 'a', 'correct', false);
    expect(stats.newWords).toEqual(['a']);
  });

  it('does not count a silent microphone as an attempt', () => {
    // Nothing was heard, so the learner did not answer. The attempt must not
    // count as correct, and it must not become a mistake either.
    const stats = applyAnswerToStats(createStats(20), 'a', 'no_speech', false);
    expect(stats.correctCount).toBe(0);
    expect(stats.incorrectCount).toBe(0);
    expect(stats.accuracy).toBe(0);
    expect(stats.mistakes).toEqual([]);
    expect(stats.newWords).toEqual([]);
  });

  it('keeps the counts of a silent microphone attempt untouched', () => {
    let stats = applyAnswerToStats(createStats(20), 'a', 'correct', true);
    stats = applyAnswerToStats(stats, 'a', 'no_speech', false);
    expect(stats.correctCount).toBe(1);
    expect(stats.incorrectCount).toBe(0);
    expect(stats.accuracy).toBe(1);
    expect(stats.mistakes).toEqual([]);
  });
});

describe('resolveLessonSize', () => {
  it('defaults to 20 words', () => {
    expect(resolveLessonSize()).toBe(DEFAULT_LESSON_SIZE);
  });

  it('clamps to the maximum', () => {
    expect(resolveLessonSize(500)).toBe(MAX_LESSON_SIZE);
  });

  it('clamps to at least one word', () => {
    expect(resolveLessonSize(0)).toBe(1);
    expect(resolveLessonSize(-5)).toBe(1);
  });

  it('accepts a valid size', () => {
    expect(resolveLessonSize(10)).toBe(10);
  });
});
