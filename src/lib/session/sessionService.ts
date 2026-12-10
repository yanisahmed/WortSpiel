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
  /**
   * The learner the session belongs to.
   *
   * A signed-in learner is keyed by their user id, an anonymous one by the
   * anonymous id.
   */
  owner: { field: 'userId' | 'anonymousId'; value: string };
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
    [options.owner.field]: options.owner.value,
    mode: options.mode,
    level: options.level,
    topic: options.topic,
    cardIds: vocabulary.map((item) => item.id),
    pendingCardIds: [],
    pendingSolvedSlots: [],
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
  owner: { field: 'userId' | 'anonymousId'; value: string },
  transcript: string,
  cardIndex: number,
  alternatives: string[] = [],
): Promise<SubmitAnswerResponse> {
  await connectToDatabase();

  const session = await Session.findOne({
    _id: sessionId,
    [owner.field]: owner.value,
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

  /**
   * Nothing was heard, so nothing was answered.
   *
   * The card stays the current one and none of the counters move. The learner
   * can simply try again — a silent microphone is not a mistake and the word
   * does not come back later.
   */
  if (grade.verdict === 'no_speech') {
    const solvedSlots = new Set(
      (session.pendingSolvedSlots ?? []).map(Number),
    );

    return {
      verdict: grade.verdict,
      reveal: toAnswerReveal(current),
      correctCount: session.correctCount,
      incorrectCount: session.incorrectCount,
      accuracy: session.accuracy,
      index: session.currentIndex,
      total: cardQueue.length,
      completed: false,
      nextCard: undefined,
      remainingWrongCount: (session.pendingCardIds ?? []).filter(
        (id, slot) => Boolean(id) && !solvedSlots.has(slot),
      ).length,
    };
  }

  const existingProgress = await getProgressRows(owner);
  const isNewWord = !existingProgress.some(
    (row) => String(row.vocabularyId) === current.id,
  );

  /**
   * The session statistics continue from what was already recorded.
   *
   * Building them from scratch would make every answer overwrite the counts
   * of the previous ones, so a lesson would only ever report its last word.
   */
  const stats: SessionStats = applyAnswerToStats(
    {
      ...createStats(session.totalWords),
      correctCount: session.correctCount,
      incorrectCount: session.incorrectCount,
      mistakes: (session.mistakes ?? []).map(String),
      newWords: (session.newWords ?? []).map(String),
    },
    current.id,
    grade.verdict,
    isNewWord,
  );

  // Record the attempt against the learner profile.
  await recordAttempt({
    owner,
    vocabularyId: current.id,
    sessionId,
    verdict: grade.verdict,
    isNewWord,
  });

  /**
   * The queue of the lesson.
   *
   * The original cards come first, the words that were answered wrongly
   * follow. A card can appear in both parts, so the position of the answered
   * card is taken from the current index rather than from the first match in
   * the queue.
   *
   * The pending entries keep their slot for the whole lesson. A word that was
   * answered correctly is marked as solved instead of being spliced away, so
   * the slots behind it do not move and no word is ever skipped.
   */
  const pendingSlots = (session.pendingCardIds ?? []).map(String);
  const solvedSlots = new Set((session.pendingSolvedSlots ?? []).map(Number));
  const answeredCardId = String(current.id);

  // The slot of the answered card inside the pending region.
  const pendingSlot =
    session.currentIndex >= session.cardIds.length
      ? session.currentIndex - session.cardIds.length
      : -1;
  const answeredPendingSlot =
    pendingSlot >= 0 && pendingSlots[pendingSlot] === answeredCardId
      ? pendingSlot
      : -1;

  if (grade.verdict === 'correct') {
    if (answeredPendingSlot >= 0) {
      // The word was said correctly, so it leaves the repeat list.
      solvedSlots.add(answeredPendingSlot);
    } else {
      const index = pendingSlots.findIndex(
        (id, slot) => id === answeredCardId && !solvedSlots.has(slot),
      );
      if (index >= 0) {
        solvedSlots.add(index);
      }
    }
  } else if (
    !pendingSlots.some(
      (id, slot) => id === answeredCardId && !solvedSlots.has(slot),
    )
  ) {
    // The word was answered wrongly, so it comes back later.
    pendingSlots.push(answeredCardId);
  }

  const queue = [...session.cardIds.map(String), ...pendingSlots];

  /**
   * Where the lesson continues.
   *
   * The lesson walks the original cards first and the pending cards after
   * them. When it walks past the end of the queue but a word is still waiting
   * to be said correctly, the lesson goes back to the first pending slot that
   * still holds a word instead of running out of cards.
   */
  const firstOpenPendingSlot = pendingSlots.findIndex(
    (id, slot) => Boolean(id) && !solvedSlots.has(slot),
  );
  const nextIndex = (() => {
    // The next slot that still holds a word. Solved slots are skipped.
    for (let index = session.currentIndex + 1; index < queue.length; index += 1) {
      if (index < session.cardIds.length) {
        return index;
      }
      const slot = index - session.cardIds.length;
      if (!solvedSlots.has(slot)) {
        return index;
      }
    }
    // The end of the queue was reached — continue with the words that are
    // still waiting.
    return firstOpenPendingSlot >= 0
      ? session.cardIds.length + firstOpenPendingSlot
      : queue.length;
  })();

  /**
   * The section is over once the lesson walked past every card of the queue
   * and no word is left waiting to be said correctly.
   *
   * The pending list is what decides it: a word that was answered wrongly
   * stays on it and comes back, so the lesson cannot end while it is not
   * empty.
   */
  const remainingPending = pendingSlots.filter(
    (id, slot) => Boolean(id) && !solvedSlots.has(slot),
  );
  const completed = nextIndex >= queue.length && remainingPending.length === 0;

  await Session.updateOne(
    { _id: sessionId, [owner.field]: owner.value },
    {
      $set: {
        currentIndex: nextIndex,
        /**
         * The pending slots keep their place for the whole lesson, so a
         * solved word leaves an empty slot behind. The solved slots are
         * recorded separately so the queue positions stay stable.
         */
        pendingCardIds: pendingSlots
          .filter(Boolean)
          .map((id) => new mongoose.Types.ObjectId(id)),
        pendingSolvedSlots: [...solvedSlots],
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
    remainingWrongCount: remainingPending.length,
  };
}

/**
 * Mark a session as finished without changing its statistics.
 */
export async function completeSession(
  sessionId: string,
  owner: { field: 'userId' | 'anonymousId'; value: string },
): Promise<void> {
  await connectToDatabase();

  await Session.updateOne(
    { _id: sessionId, [owner.field]: owner.value },
    { $set: { status: 'completed', completedAt: new Date() } },
  );
}

/**
 * Load a session record.
 */
export async function getSession(
  sessionId: string,
  owner: { field: 'userId' | 'anonymousId'; value: string },
) {
  await connectToDatabase();
  return Session.findOne({
    _id: sessionId,
    [owner.field]: owner.value,
  }).lean();
}
