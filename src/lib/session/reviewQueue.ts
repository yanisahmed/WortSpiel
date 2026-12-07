/**
 * Logic for the "Review Mistakes" mode.
 *
 * A word leaves the queue as soon as the learner recalls it correctly.
 */

/** One item of the mistake queue. */
export type MistakeEntry = {
  vocabularyId: string;
  /** How often the learner has answered this word incorrectly. */
  wrongCount: number;
};

/**
 * Build the queue of words still to review from a session's mistakes.
 */
export function buildReviewQueue(
  mistakes: string[],
  wrongCounts: Map<string, number> = new Map(),
): MistakeEntry[] {
  return mistakes.map((vocabularyId) => ({
    vocabularyId,
    wrongCount: wrongCounts.get(vocabularyId) ?? 1,
  }));
}

/**
 * Remove a word from the queue once it has been recalled correctly.
 */
export function removeFromQueue(
  queue: MistakeEntry[],
  vocabularyId: string,
): MistakeEntry[] {
  return queue.filter((entry) => entry.vocabularyId !== vocabularyId);
}

/**
 * How many of the original mistakes were fixed during the review.
 */
export function countFixedMistakes(
  originalCount: number,
  remainingQueue: MistakeEntry[],
): number {
  return Math.max(0, originalCount - remainingQueue.length);
}
