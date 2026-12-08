import type { AnswerReveal, CardPayload } from './vocabulary';

export type { AnswerReveal, CardPayload };

/** Learning modes shipped in the MVP. */
export type SessionMode = 'speak' | 'review';

export type SessionStatus = 'active' | 'completed' | 'abandoned';

/** Lifecycle of a practice session. */
export type SessionRecord = {
  id: string;
  anonymousId: string;
  mode: SessionMode;
  level?: string;
  topic?: string;
  cardIds: string[];
  currentIndex: number;
  status: SessionStatus;
  totalWords: number;
  correctCount: number;
  incorrectCount: number;
  accuracy: number;
  mistakes: string[];
  newWords: string[];
  startedAt: string;
  completedAt?: string;
};

/**
 * Outcome of grading a learner answer.
 *
 * `low_confidence` means the transcript was close enough to the expected
 * answer that a hard "wrong" verdict would probably be a recognition error.
 */
export type Verdict =
  | 'correct'
  | 'incorrect'
  | 'low_confidence'
  | 'no_speech'
  | 'error';

/** Result of validating a transcript against a vocabulary item. */
export type ValidationResult = {
  verdict: Verdict;
  /** The accepted form that matched, if any. */
  matchedForm?: string;
  /** True when the answer matched including the article. */
  articleMatched: boolean;
  /** Normalized similarity (0–1) against the closest accepted form. */
  similarity: number;
  /** The accepted forms considered for this item. */
  acceptedForms: string[];
};

/** Request payload for submitting an answer. */
export type SubmitAnswerRequest = {
  transcript: string;
  /** Recognition result identity, used to drop duplicate finals. */
  resultId?: string;
  /** Index of the card the learner believes they are answering. */
  cardIndex: number;
};

/** Response payload after grading an answer. */
export type SubmitAnswerResponse = {
  verdict: Verdict;
  reveal: AnswerReveal;
  correctCount: number;
  incorrectCount: number;
  accuracy: number;
  index: number;
  total: number;
  completed: boolean;
  /** The next card, absent once the session is finished. */
  nextCard?: CardPayload;
  /**
   * How many words still have to be said correctly.
   *
   * The section only ends when this reaches zero.
   */
  remainingWrongCount: number;
};

/** Payload used to build a session summary screen. */
export type SessionSummaryData = {
  sessionId: string;
  mode: SessionMode;
  level?: string;
  topic?: string;
  totalWords: number;
  correctCount: number;
  incorrectCount: number;
  accuracy: number;
  newWords: number;
  mistakes: { bangla: string; german: string; article?: string }[];
  mistakesFixed: number;
};
