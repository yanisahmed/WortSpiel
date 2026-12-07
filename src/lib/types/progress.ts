/** How far a learner has progressed with a given vocabulary item. */
export type MasteryStatus = 'new' | 'learning' | 'review' | 'mastered';

export const MASTERY_STATUSES: readonly MasteryStatus[] = [
  'new',
  'learning',
  'review',
  'mastered',
] as const;

/** Persisted per-item learning progress. */
export type ProgressRecord = {
  id?: string;
  anonymousId: string;
  /** Populated once real authentication is added; optional in the MVP. */
  userId?: string;
  vocabularyId: string;
  attempts: number;
  correctAttempts: number;
  incorrectAttempts: number;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  masteryStatus: MasteryStatus;
  lastSessionId?: string;
};

/** Aggregate statistics shown on the dashboard. */
export type DashboardStats = {
  wordsPracticed: number;
  totalAttempts: number;
  correctAttempts: number;
  accuracy: number;
  sessionsCompleted: number;
  sessionStreak: number;
  wordsDueForReview: number;
  wordsToReview: number;
};
