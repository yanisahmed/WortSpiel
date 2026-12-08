import 'server-only';

import mongoose from 'mongoose';

import { connectToDatabase } from '@/lib/db/connect';
import { Session } from '@/lib/db/models/Session';
import { getProgressRows, recordAttempt } from '@/lib/progress/recorder';
import {
  getLessonQueue,
  getVocabularyByIds,
} from '@/lib/data/vocabularyRepository';
import {
  applyAnswerToStats,
  createStats,
  gradeAnswer,
  resolveLessonSize,
  type SessionStats,
} from '@/lib/session/engine';
import type {
  CardPayload,
  Level,
  AnswerReveal,
} from '@/lib/types/vocabulary';
import type { SessionMode, SubmitAnswerResponse } from '@/lib/types/session';

/** Options for starting a session. */
export type StartSessionOptions = {
  anonymousId: string;
  mode: SessionMode;
  level?: Level;
  topic?: string;
  count?: number;
  /** Explicit card list, used by the review mode. */
  vocabularyIds?: string[];
};

/** The created session with its first card. */
export type StartedSession = {
  sessionId: string;
  card: CardPayload;
  total: number;
};

/**
 * Build the public card payload for a vocabulary item.
 *
 * The expected German answer is deliberately excluded: it is only revealed
 * after the learner has answered.
 */
export function toCardPayload(
  vocabulary: {
    id: string;
    bangla: string;
    level: Level;
    topic: string;
    partOfSpeech: CardPayload['partOfSpeech'];
  },
  index: number,
  total: number,
  articleHint?: string,
): CardPayload {
  return {
    id: vocabulary.id,
    bangla: vocabulary.bangla,
    level: vocabulary.level,
    topic: vocabulary.topic,
    partOfSpeech: vocabulary.partOfSpeech,
    articleHint: articleHint as CardPayload['articleHint'],
    index,
    total,
  };
}

/**
 * Build the answer reveal payload.
 */
export function toAnswerReveal(vocabulary: {
  german: string;
  article?: string;
  pronunciation?: string;
  exampleSentence?: string;
  exampleBangla?: string;
}): AnswerReveal {
  return {
    german: vocabulary.german,
    article: vocabulary.article as AnswerReveal['article'],
    pronunciation: vocabulary.pronunciation,
    exampleSentence: vocabulary.exampleSentence,
    exampleBangla: vocabulary.exampleBangla,
  };
}

/**
 * Create a new practice session and return its first card.
 */
export async function startSession(
  options: StartSessionOptions,
): Promise<StartedSession> {
  await connectToDatabase();

  const vocabulary =
    options.vocabularyIds && options.vocabularyIds.length > 0
      ? await getVocabularyByIds(options.vocabularyIds)
      : await getLessonQueue({
          level: options.level ?? 'A1',
          topic: options.topic,
          count: resolveLessonSize(options.count),
        });

  if (vocabulary.length === 0) {
    throw new Error('NO_VOCABULARY');
  }

  const session = await Session.create({
    anonymousId: options.anonymousId,
    mode: options.mode,
    level: options.level,
    topic: options.topic,
    cardIds: vocabulary.map((item) => item.id),
    pendingCardIds: [],
    currentIndex: 0,
    status: 'active',
    totalWords: vocabulary.length,
    correctCount: 0,
    incorrectCount: 0,
    accuracy: 0,
    mistakes: [],
    newWords: [],
    startedAt: new Date(),
  });

  return {
    sessionId: String(session._id),
    card: toCardPayload(vocabulary[0]!, 0, vocabulary.length),
    total: vocabulary.length,
  };
}

/**
 * Grade an answer against the current card and advance the session.
 *
 * The card index is checked against the session state, so a duplicated or
 * stale submission is rejected instead of advancing twice.
 */
export async function submitAnswer(
  sessionId: string,
  anonymousId: string,
  transcript: string,
  cardIndex: number,
  alternatives: string[] = [],
): Promise<SubmitAnswerResponse> {
  await connectToDatabase();

  const session = await Session.findOne({
    _id: sessionId,
    anonymousId,
  }).lean();

  if (!session) {
    throw new Error('SESSION_NOT_FOUND');
  }

  if (session.status !== 'active') {
    throw new Error('SESSION_NOT_ACTIVE');
  }

  if (cardIndex !== session.currentIndex) {
    throw new Error('STALE_CARD');
  }

  /**
   * The queue holds the original cards followed by the ones that still have
   * to be said correctly, so `currentIndex` is looked up in the combined
   * queue rather than in the original card list.
   */
  const cardQueue = [
    ...session.cardIds.map(String),
    ...(session.pendingCardIds ?? []).map(String),
  ];
  const currentId = cardQueue[session.currentIndex];

  if (!currentId) {
    throw new Error('CARD_NOT_FOUND');
  }

  const vocabulary = await getVocabularyByIds([currentId]);
  const current = vocabulary[0];
  if (!current) {
    throw new Error('CARD_NOT_FOUND');
  }

  const grade = gradeAnswer(transcript, current, alternatives);

  const existingProgress = await getProgressRows(anonymousId);
  const isNewWord = !existingProgress.some(
    (row) => String(row.vocabularyId) === current.id,
  );

  const stats: SessionStats = applyAnswerToStats(
    createStats(session.totalWords),
    current.id,
    grade.verdict,
    isNewWord,
  );

  // Record the attempt against the learner profile.
  await recordAttempt({
    anonymousId,
    vocabularyId: current.id,
    sessionId,
    verdict: grade.verdict,
    isNewWord,
  });

  /**
   * Cards the learner still has to say correctly.
   *
   * A wrong answer puts the card back on the list; a correct answer takes it
   * off again. The section only ends once the list is empty.
   */
  const pendingCardIds = (session.pendingCardIds ?? []).map(String);
  const answeredCardId = String(current.id);

  if (grade.verdict === 'correct') {
    const index = pendingCardIds.indexOf(answeredCardId);
    if (index >= 0) {
      pendingCardIds.splice(index, 1);
    }
  } else if (!pendingCardIds.includes(answeredCardId)) {
    pendingCardIds.push(answeredCardId);
  }

  // The queue continues with the pending cards once the original ones are done.
  const queue = [...session.cardIds.map(String), ...pendingCardIds];
  const queueIndex = queue.indexOf(answeredCardId, session.currentIndex);
  const nextIndex = queueIndex >= 0 ? queueIndex + 1 : session.currentIndex;
  const completed = nextIndex >= queue.length;

  await Session.updateOne(
    { _id: sessionId, anonymousId },
    {
      $set: {
        currentIndex: nextIndex,
        pendingCardIds: pendingCardIds.map(
          (id) => new mongoose.Types.ObjectId(id),
        ),
        correctCount: stats.correctCount,
        incorrectCount: stats.incorrectCount,
        accuracy: stats.accuracy,
        mistakes: stats.mistakes,
        newWords: stats.newWords,
        status: completed ? 'completed' : 'active',
        ...(completed ? { completedAt: new Date() } : {}),
      },
    },
  );

  let nextCard: CardPayload | undefined;
  if (!completed) {
    const nextVocabulary = await getVocabularyByIds([queue[nextIndex] as string]);
    const next = nextVocabulary[0];
    if (next) {
      nextCard = toCardPayload(next, nextIndex, queue.length);
    }
  }

  return {
    verdict: grade.verdict,
    reveal: toAnswerReveal(current),
    correctCount: stats.correctCount,
    incorrectCount: stats.incorrectCount,
    accuracy: stats.accuracy,
    index: nextIndex,
    total: queue.length,
    completed,
    nextCard,
    remainingWrongCount: pendingCardIds.length,
  };
}

/**
 * Mark a session as finished without changing its statistics.
 */
export async function completeSession(
  sessionId: string,
  anonymousId: string,
): Promise<void> {
  await connectToDatabase();

  await Session.updateOne(
    { _id: sessionId, anonymousId },
    { $set: { status: 'completed', completedAt: new Date() } },
  );
}

/**
 * Load a session record.
 */
export async function getSession(sessionId: string, anonymousId: string) {
  await connectToDatabase();
  return Session.findOne({ _id: sessionId, anonymousId }).lean();
}
