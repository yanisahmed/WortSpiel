import type { MasteryStatus } from '@/lib/types/progress';

/**
 * Review intervals in days for the simple spaced-repetition box.
 *
 * The MVP only surfaces the "words due for review" count; the full
 * scheduler is a later milestone.
 */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 21] as const;

/**
 * Compute the next review date for a word.
 *
 * `streak` counts how many successful review rounds the word has passed.
 */
export function computeNextReviewAt(
  streak: number,
  from: Date = new Date(),
): Date {
  const index = Math.min(streak, REVIEW_INTERVALS_DAYS.length - 1);
  const days = REVIEW_INTERVALS_DAYS[index] ?? REVIEW_INTERVALS_DAYS[0];

  const next = new Date(from);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * The mastery level implied by the current progress.
 *
 * A word is never `mastered` from a single correct answer: it needs three
 * correct attempts spread over separate sessions.
 */
export function resolveMasteryStatus(
  correctAttempts: number,
  incorrectAttempts: number,
  distinctSessions: number,
): MasteryStatus {
  if (correctAttempts === 0) {
    return 'new';
  }

  // A recent mistake sends the word back to learning.
  if (incorrectAttempts > correctAttempts) {
    return 'learning';
  }

  if (distinctSessions >= 3 && correctAttempts >= 3) {
    return 'mastered';
  }

  if (distinctSessions >= 2 && correctAttempts >= 2) {
    return 'review';
  }

  return 'learning';
}

/**
 * How many words are due for review on a given date.
 */
export function isDueForReview(nextReviewAt: Date | undefined, now: Date = new Date()): boolean {
  if (!nextReviewAt) {
    return false;
  }
  return nextReviewAt.getTime() <= now.getTime();
}
