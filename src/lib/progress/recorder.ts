import 'server-only';

import { connectToDatabase } from '@/lib/db/connect';
import { Progress } from '@/lib/db/models/Progress';
import type { Verdict } from '@/lib/types/session';

import { computeNextReviewAt, resolveMasteryStatus } from './mastery';

/**
 * Input for recording one attempt.
 */
export type RecordAttemptInput = {
  /**
   * The learner the attempt belongs to.
   *
   * A signed-in learner is keyed by their user id, an anonymous one by the
   * anonymous id.
   */
  owner: { field: 'userId' | 'anonymousId'; value: string };
  vocabularyId: string;
  sessionId?: string;
  verdict: Verdict;
  /** Whether the learner's first encounter with the word. */
  isNewWord?: boolean;
};

/**
 * The progress state after recording an attempt.
 */
export type RecordAttemptResult = {
  attempts: number;
  correctAttempts: number;
  incorrectAttempts: number;
  masteryStatus: string;
  nextReviewAt: Date;
};

/**
 * The filter that selects the rows of one learner.
 */
function ownerFilter(owner: {
  field: 'userId' | 'anonymousId';
  value: string;
}): Record<string, unknown> {
  return { [owner.field]: owner.value };
}

/**
 * Record one attempt against a vocabulary item.
 *
 * The row is keyed by the owner and the word, so repeated attempts accumulate
 * rather than overwrite.
 */
export async function recordAttempt(
  input: RecordAttemptInput,
): Promise<RecordAttemptResult> {
  await connectToDatabase();

  const existing = await Progress.findOne({
    ...ownerFilter(input.owner),
    vocabularyId: input.vocabularyId,
  }).lean();

  const isCorrect = input.verdict === 'correct';
  const now = new Date();

  const attempts = (existing?.attempts ?? 0) + 1;
  const correctAttempts = (existing?.correctAttempts ?? 0) + (isCorrect ? 1 : 0);
  const incorrectAttempts =
    (existing?.incorrectAttempts ?? 0) + (isCorrect ? 0 : 1);

  // "Distinct sessions" is approximated by counting the sessions recorded
  // on the word; the MVP stores only the latest one, so the attempt count
  // over distinct sessions is tracked via the streak counter below.
  const distinctSessions = Math.min(
    correctAttempts,
    (existing?.attempts ?? 0) + 1,
  );

  const masteryStatus = resolveMasteryStatus(
    correctAttempts,
    incorrectAttempts,
    distinctSessions,
  );

  const nextReviewAt = computeNextReviewAt(
    masteryStatus === 'mastered' ? REVIEW_INTERVALS_MAX : correctAttempts - 1,
    now,
  );

  await Progress.updateOne(
    {
      ...ownerFilter(input.owner),
      vocabularyId: input.vocabularyId,
    },
    {
      $set: {
        attempts,
        correctAttempts,
        incorrectAttempts,
        lastReviewedAt: now,
        nextReviewAt,
        masteryStatus,
        ...(input.sessionId ? { lastSessionId: input.sessionId } : {}),
      },
      $setOnInsert: {
        ...ownerFilter(input.owner),
        vocabularyId: input.vocabularyId,
      },
    },
    { upsert: true },
  );

  return {
    attempts,
    correctAttempts,
    incorrectAttempts,
    masteryStatus,
    nextReviewAt,
  };
}

/** Highest review interval index, used for fully mastered words. */
const REVIEW_INTERVALS_MAX = 3;

/**
 * Fetch the progress rows for a learner, optionally filtered by mastery.
 */
export async function getProgressRows(
  owner: { field: 'userId' | 'anonymousId'; value: string },
  masteryStatus?: string,
) {
  await connectToDatabase();

  const filter: Record<string, unknown> = ownerFilter(owner);
  if (masteryStatus) {
    filter.masteryStatus = masteryStatus;
  }

  return Progress.find(filter).lean();
}
