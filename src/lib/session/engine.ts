import type { SessionMode, Verdict } from '@/lib/types/session';
import type { Level, VocabularyItem } from '@/lib/types/vocabulary';

import { validateAnswer } from '@/lib/validation/germanAnswer';

/** Default number of words in a lesson. */
export const DEFAULT_LESSON_SIZE = 20;

/** Maximum number of words a single session may contain. */
export const MAX_LESSON_SIZE = 60;

/** A card queued for practice. */
export type QueuedCard = {
  vocabularyId: string;
  index: number;
};

/** The result of grading one answer. */
export type GradeResult = {
  verdict: Verdict;
  matchedForm?: string;
  articleMatched: boolean;
  similarity: number;
  acceptedForms: string[];
};

/** Running statistics for a session. */
export type SessionStats = {
  totalWords: number;
  correctCount: number;
  incorrectCount: number;
  accuracy: number;
  mistakes: string[];
  newWords: string[];
};

/**
 * Grade a learner transcript against the expected German answer.
 *
 * All recognition alternatives are checked, because the correct word often
 * arrives as alternative two or three.
 */
export function gradeAnswer(
  transcript: string,
  vocabulary: VocabularyItem,
  alternatives: string[] = [],
): GradeResult {
  const candidates = [transcript, ...alternatives].filter(
    (value) => typeof value === 'string' && value.trim().length > 0,
  );

  let best: GradeResult | null = null;

  for (const candidate of candidates) {
    const result = validateAnswer(candidate, vocabulary);
    const graded: GradeResult = {
      verdict: result.verdict,
      matchedForm: result.matchedForm,
      articleMatched: result.articleMatched,
      similarity: result.similarity,
      acceptedForms: result.acceptedForms,
    };

    // An exact match always wins.
    if (graded.verdict === 'correct') {
      return graded;
    }

    // Otherwise keep the closest candidate.
    if (!best || graded.similarity > best.similarity) {
      best = graded;
    }
  }

  return (
    best ?? {
      verdict: 'no_speech',
      articleMatched: false,
      similarity: 0,
      acceptedForms: [],
    }
  );
}

/**
 * Build a lesson queue from the given vocabulary items.
 */
export function buildQueue(items: VocabularyItem[]): QueuedCard[] {
  return items.map((item, index) => ({
    vocabularyId: item.id,
    index,
  }));
}

/**
 * Update the session statistics after an answer.
 *
 * A "low confidence" answer counts as incorrect — the learner has not yet
 * demonstrated recall. A "no speech" answer is not an attempt at all: the
 * microphone did not pick anything up, so it neither counts as correct nor as
 * a mistake, and the word is not queued for a repeat.
 */
export function applyAnswerToStats(
  stats: SessionStats,
  vocabularyId: string,
  verdict: Verdict,
  isNewWord: boolean,
): SessionStats {
  // Nothing was heard, so there is nothing to count.
  if (verdict === 'no_speech') {
    return stats;
  }

  const isCorrect = verdict === 'correct';

  const correctCount = stats.correctCount + (isCorrect ? 1 : 0);
  const incorrectCount = stats.incorrectCount + (isCorrect ? 0 : 1);
  const attempts = correctCount + incorrectCount;

  const mistakes = isCorrect
    ? stats.mistakes
    : stats.mistakes.includes(vocabularyId)
      ? stats.mistakes
      : [...stats.mistakes, vocabularyId];

  const newWords =
    isNewWord && !stats.newWords.includes(vocabularyId)
      ? [...stats.newWords, vocabularyId]
      : stats.newWords;

  return {
    ...stats,
    correctCount,
    incorrectCount,
    accuracy: attempts === 0 ? 0 : correctCount / attempts,
    mistakes,
    newWords,
  };
}

/**
 * Build the initial statistics for a session.
 */
export function createStats(totalWords: number): SessionStats {
  return {
    totalWords,
    correctCount: 0,
    incorrectCount: 0,
    accuracy: 0,
    mistakes: [],
    newWords: [],
  };
}

/**
 * Options for creating a session.
 */
export type CreateSessionOptions = {
  mode: SessionMode;
  level?: Level;
  topic?: string;
  count?: number;
  vocabularyIds?: string[];
};

/**
 * Clamp the requested lesson size into the allowed range.
 */
export function resolveLessonSize(count?: number): number {
  if (count === undefined || count === null || Number.isNaN(count)) {
    return DEFAULT_LESSON_SIZE;
  }
  return Math.min(MAX_LESSON_SIZE, Math.max(1, Math.floor(count)));
}
