import type { DashboardStats } from '@/lib/types/progress';

import { isDueForReview } from '@/lib/progress/mastery';

/** Aggregated progress rows used to build the dashboard statistics. */
export type StatsInput = {
  attempts: number;
  correctAttempts: number;
  vocabularyIds: string[];
  masteryStatuses: string[];
  nextReviewDates: (Date | undefined)[];
  sessionsCompleted: number;
  sessionStreak: number;
};

/**
 * Build the dashboard statistics from the learner's progress rows.
 */
export function buildDashboardStats(input: StatsInput): DashboardStats {
  const wordsPracticed = input.vocabularyIds.length;
  const accuracy =
    input.attempts === 0 ? 0 : input.correctAttempts / input.attempts;

  const wordsDueForReview = input.nextReviewDates.filter((date) =>
    isDueForReview(date),
  ).length;

  const wordsToReview = input.masteryStatuses.filter(
    (status) => status === 'learning' || status === 'review',
  ).length;

  return {
    wordsPracticed,
    totalAttempts: input.attempts,
    correctAttempts: input.correctAttempts,
    accuracy,
    sessionsCompleted: input.sessionsCompleted,
    sessionStreak: input.sessionStreak,
    wordsDueForReview,
    wordsToReview,
  };
}

/**
 * Format an accuracy ratio as a percentage string.
 */
export function formatAccuracy(accuracy: number): string {
  return `${Math.round(accuracy * 100)}%`;
}
