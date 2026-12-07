import { describe, expect, it } from 'vitest';

import {
  computeNextReviewAt,
  isDueForReview,
  resolveMasteryStatus,
  REVIEW_INTERVALS_DAYS,
} from '@/lib/progress/mastery';
import { buildDashboardStats, formatAccuracy } from '@/lib/session/stats';
import {
  buildReviewQueue,
  countFixedMistakes,
  removeFromQueue,
} from '@/lib/session/reviewQueue';

describe('resolveMasteryStatus', () => {
  it('is new before any correct answer', () => {
    expect(resolveMasteryStatus(0, 3, 1)).toBe('new');
  });

  it('is learning after the first correct answer', () => {
    expect(resolveMasteryStatus(1, 0, 1)).toBe('learning');
  });

  it('never grants mastery after a single correct answer', () => {
    expect(resolveMasteryStatus(1, 0, 1)).not.toBe('mastered');
  });

  it('is review after two successful sessions', () => {
    expect(resolveMasteryStatus(2, 0, 2)).toBe('review');
  });

  it('is mastered after three successful sessions', () => {
    expect(resolveMasteryStatus(3, 0, 3)).toBe('mastered');
  });

  it('falls back to learning when mistakes dominate', () => {
    expect(resolveMasteryStatus(1, 4, 3)).toBe('learning');
  });
});

describe('computeNextReviewAt', () => {
  it('uses the first interval for a new word', () => {
    const from = new Date('2024-01-01T00:00:00Z');
    const next = computeNextReviewAt(0, from);
    expect(next.getTime() - from.getTime()).toBe(
      REVIEW_INTERVALS_DAYS[0] * 24 * 60 * 60 * 1000,
    );
  });

  it('increases the interval with the streak', () => {
    const from = new Date('2024-01-01T00:00:00Z');
    const early = computeNextReviewAt(0, from);
    const later = computeNextReviewAt(2, from);
    expect(later.getTime()).toBeGreaterThan(early.getTime());
  });

  it('caps at the longest interval', () => {
    const from = new Date('2024-01-01T00:00:00Z');
    const max = computeNextReviewAt(99, from);
    const capped = computeNextReviewAt(
      REVIEW_INTERVALS_DAYS.length - 1,
      from,
    );
    expect(max.getTime()).toBe(capped.getTime());
  });
});

describe('isDueForReview', () => {
  it('is due when the review date has passed', () => {
    const now = new Date('2024-06-01');
    expect(isDueForReview(new Date('2024-01-01'), now)).toBe(true);
  });

  it('is not due in the future', () => {
    const now = new Date('2024-06-01');
    expect(isDueForReview(new Date('2024-12-01'), now)).toBe(false);
  });

  it('is not due without a review date', () => {
    expect(isDueForReview(undefined)).toBe(false);
  });
});

describe('buildDashboardStats', () => {
  it('aggregates the learner progress', () => {
    const stats = buildDashboardStats({
      attempts: 10,
      correctAttempts: 8,
      vocabularyIds: ['a', 'b', 'c'],
      masteryStatuses: ['learning', 'review', 'mastered'],
      nextReviewDates: [
        new Date('2020-01-01'),
        new Date('2999-01-01'),
        undefined,
      ],
      sessionsCompleted: 4,
      sessionStreak: 2,
    });

    expect(stats.wordsPracticed).toBe(3);
    expect(stats.accuracy).toBeCloseTo(0.8);
    expect(stats.wordsDueForReview).toBe(1);
    expect(stats.wordsToReview).toBe(2);
    expect(stats.sessionsCompleted).toBe(4);
  });

  it('handles a learner with no progress', () => {
    const stats = buildDashboardStats({
      attempts: 0,
      correctAttempts: 0,
      vocabularyIds: [],
      masteryStatuses: [],
      nextReviewDates: [],
      sessionsCompleted: 0,
      sessionStreak: 0,
    });

    expect(stats.accuracy).toBe(0);
    expect(stats.wordsPracticed).toBe(0);
  });
});

describe('formatAccuracy', () => {
  it('formats a ratio as a percentage', () => {
    expect(formatAccuracy(0.855)).toBe('86%');
    expect(formatAccuracy(0)).toBe('0%');
    expect(formatAccuracy(1)).toBe('100%');
  });
});

describe('review queue', () => {
  it('builds a queue from the session mistakes', () => {
    const queue = buildReviewQueue(['a', 'b'], new Map([['a', 2]]));
    expect(queue).toEqual([
      { vocabularyId: 'a', wrongCount: 2 },
      { vocabularyId: 'b', wrongCount: 1 },
    ]);
  });

  it('removes a recalled word from the queue', () => {
    const queue = buildReviewQueue(['a', 'b']);
    expect(removeFromQueue(queue, 'a')).toEqual([
      { vocabularyId: 'b', wrongCount: 1 },
    ]);
  });

  it('counts the fixed mistakes', () => {
    const queue = buildReviewQueue(['a', 'b', 'c']);
    const remaining = removeFromQueue(queue, 'a');
    expect(countFixedMistakes(3, remaining)).toBe(1);
  });
});
