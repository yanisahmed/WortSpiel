import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { Progress } from '@/lib/db/models/Progress';
import { Session } from '@/lib/db/models/Session';
import { Vocabulary } from '@/lib/db/models/Vocabulary';
import { recordAttempt } from '@/lib/progress/recorder';
import { getVocabularyByIds } from '@/lib/data/vocabularyRepository';
import { upsertVocabulary } from '@/lib/data/vocabularyRepository';
import { submitAnswer, startSession } from '@/lib/session/sessionService';

import {
  clearDatabase,
  startDatabase,
  stopDatabase,
} from './helpers/database';

/**
 * Integration tests for the database-backed layer.
 *
 * They run against an in-memory MongoDB, so they exercise the real Mongoose
 * schemas, indexes and queries.
 */
describe('database layer', () => {
  beforeAll(async () => {
    await startDatabase('wortspiel_test_database');
  });

  afterAll(async () => {
    await stopDatabase();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  it('rejects an invalid level in the vocabulary schema', async () => {
    await expect(
      Vocabulary.create({
        bangla: 'পানি',
        german: 'Wasser',
        partOfSpeech: 'noun',
        level: 'C2',
        topic: 'Food & Drinks',
      }),
    ).rejects.toThrow();
  });

  it('upserts vocabulary records idempotently', async () => {
    const seed = {
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das' as const,
      alternatives: [],
      partOfSpeech: 'noun' as const,
      requireArticle: true,
      level: 'A1' as const,
      topic: 'Food & Drinks',
      pronunciation: 'VA-ser',
      exampleSentence: 'Das Wasser ist klar.',
      exampleBangla: 'পানি পরিষ্কার।',
    };

    await upsertVocabulary([seed]);
    await upsertVocabulary([seed]);

    const count = await Vocabulary.countDocuments();
    expect(count).toBe(1);
  });

  it('rejects a duplicate (anonymousId, vocabularyId) progress row', async () => {
    const vocabulary = await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
    });

    await Progress.create({
      anonymousId: 'anon-1',
      vocabularyId: vocabulary._id,
      attempts: 1,
      correctAttempts: 1,
      masteryStatus: 'learning',
    });

    await expect(
      Progress.create({
        anonymousId: 'anon-1',
        vocabularyId: vocabulary._id,
        attempts: 1,
        correctAttempts: 1,
        masteryStatus: 'learning',
      }),
    ).rejects.toThrow();
  });

  it('accumulates attempts on a word', async () => {
    const vocabulary = await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
    });

    await recordAttempt({
      owner: { field: 'anonymousId', value: 'anon-1' },
      vocabularyId: String(vocabulary._id),
      verdict: 'correct',
    });
    const result = await recordAttempt({
      owner: { field: 'anonymousId', value: 'anon-1' },
      vocabularyId: String(vocabulary._id),
      verdict: 'incorrect',
    });

    expect(result.attempts).toBe(2);
    expect(result.correctAttempts).toBe(1);
    expect(result.incorrectAttempts).toBe(1);
  });

  it('never grants mastery after a single correct attempt', async () => {
    const vocabulary = await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
    });

    const result = await recordAttempt({
      owner: { field: 'anonymousId', value: 'anon-1' },
      vocabularyId: String(vocabulary._id),
      verdict: 'correct',
    });

    expect(result.masteryStatus).not.toBe('mastered');
  });

  it('keeps progress separate per anonymous id', async () => {
    const vocabulary = await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
    });

    await recordAttempt({
      owner: { field: 'anonymousId', value: 'anon-1' },
      vocabularyId: String(vocabulary._id),
      verdict: 'correct',
    });
    await recordAttempt({
      owner: { field: 'anonymousId', value: 'anon-2' },
      vocabularyId: String(vocabulary._id),
      verdict: 'incorrect',
    });

    const rows = await Progress.find({}).lean();
    expect(rows).toHaveLength(2);
  });

  it('creates a session with the first card', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    expect(started.card.bangla).toBe('পানি');
    expect(started.card.index).toBe(0);
    expect(started.total).toBe(1);
  });

  it('grades a correct answer and advances the session', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'চা',
        german: 'Tee',
        article: 'der',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'TEH',
        exampleSentence: 'Der Tee ist heiß.',
        exampleBangla: 'চা গরম।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    // The lesson queue is shuffled, so read the actual first card.
    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);
    const expectedAnswer = `${first[0]!.article} ${first[0]!.german}`;

    const result = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      expectedAnswer,
      0,
    );

    expect(result.verdict).toBe('correct');
    expect(result.correctCount).toBe(1);
    expect(result.completed).toBe(false);
    expect(result.nextCard).toBeDefined();
  });

  it('rejects a duplicate answer for the same card', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'চা',
        german: 'Tee',
        article: 'der',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'TEH',
        exampleSentence: 'Der Tee ist heiß.',
        exampleBangla: 'চা গরম।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);

    await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      `${first[0]!.article} ${first[0]!.german}`,
      0,
    );

    // The card index has moved on — the old index is stale.
    await expect(
      submitAnswer(
        started.sessionId,
        { field: 'anonymousId', value: 'anon-1' },
        `${first[0]!.article} ${first[0]!.german}`,
        0,
      ),
    ).rejects.toThrow('STALE_CARD');
  });

  it('records a wrong answer as a mistake', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'চা',
        german: 'Tee',
        article: 'der',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'TEH',
        exampleSentence: 'Der Tee ist heiß.',
        exampleBangla: 'চা গরম।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const result = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      'Banane',
      0,
    );

    expect(result.verdict).toBe('incorrect');
    expect(result.incorrectCount).toBe(1);

    const storedSession = await Session.findById(started.sessionId).lean();
    expect(storedSession?.mistakes).toHaveLength(1);
  });

  it('keeps the card when the microphone heard nothing', async () => {
    // A silent microphone is not a mistake. The card stays the current one,
    // the counters do not move and the word does not come back later.
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-silent' },
      mode: 'speak',
      level: 'A1',
      count: 1,
    });

    const result = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-silent' },
      '   ',
      0,
    );

    expect(result.verdict).toBe('no_speech');
    expect(result.completed).toBe(false);
    expect(result.correctCount).toBe(0);
    expect(result.incorrectCount).toBe(0);
    expect(result.index).toBe(0);
    expect(result.remainingWrongCount).toBe(0);

    const storedSession = await Session.findById(started.sessionId).lean();
    // The card did not move on.
    expect(storedSession?.currentIndex).toBe(0);
    expect(storedSession?.mistakes).toHaveLength(0);
    // The word was not queued for a repeat.
    expect(storedSession?.pendingCardIds ?? []).toHaveLength(0);

    // The learner can still answer the same card afterwards.
    const answer = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-silent' },
      'das Wasser',
      0,
    );
    expect(answer.verdict).toBe('correct');
    expect(answer.correctCount).toBe(1);
  });

  it('completes the session after the last card', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);

    const result = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      `${first[0]!.article} ${first[0]!.german}`,
      0,
    );

    expect(result.completed).toBe(true);
    expect(result.nextCard).toBeUndefined();

    const storedSession = await Session.findById(started.sessionId).lean();
    expect(storedSession?.status).toBe('completed');
  });

  it('rejects an answer from a different learner', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    await expect(
      submitAnswer(started.sessionId, { field: 'anonymousId', value: 'anon-2' }, 'das Wasser', 0),
    ).rejects.toThrow('SESSION_NOT_FOUND');
  });

  it('repeats a wrong word until it is answered correctly', async () => {
    await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
      pronunciation: 'VA-ser',
      exampleSentence: 'Das Wasser ist klar.',
      exampleBangla: 'পানি পরিষ্কার।',
    });

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);
    const correctAnswer = `${first[0]!.article} ${first[0]!.german}`;

    // A wrong answer puts the word on the repeat list.
    const wrong = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      'Banane',
      0,
    );

    expect(wrong.verdict).toBe('incorrect');
    expect(wrong.remainingWrongCount).toBe(1);
    // The session is not over — the word has to come back.
    expect(wrong.completed).toBe(false);
    expect(wrong.nextCard?.id).toBe(first[0]!.id);

    // Answering it correctly takes it off the repeat list and ends the lesson.
    const correct = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      correctAnswer,
      1,
    );

    expect(correct.verdict).toBe('correct');
    expect(correct.remainingWrongCount).toBe(0);
    expect(correct.completed).toBe(true);
    expect(correct.nextCard).toBeUndefined();

    const stored = await Session.findById(started.sessionId).lean();
    expect(unsolvedPendingCount(stored!)).toBe(0);
    expect(stored?.status).toBe('completed');
  });

  it('keeps a wrong word on the repeat list until it is said correctly', async () => {
    await Vocabulary.create({
      bangla: 'পানি',
      german: 'Wasser',
      article: 'das',
      partOfSpeech: 'noun',
      requireArticle: true,
      level: 'A1',
      topic: 'Food & Drinks',
      pronunciation: 'VA-ser',
      exampleSentence: 'Das Wasser ist klar.',
      exampleBangla: 'পানি পরিষ্কার।',
    });

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-1' },
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);

    // Wrong twice in a row — the word is only queued once.
    await submitAnswer(started.sessionId, { field: 'anonymousId', value: 'anon-1' }, 'Banane', 0);
    const second = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-1' },
      'Apfel',
      1,
    );

    expect(second.verdict).toBe('incorrect');
    expect(second.remainingWrongCount).toBe(1);

    const stored = await Session.findById(started.sessionId).lean();
    expect(stored?.pendingCardIds).toHaveLength(1);
    expect(String(stored?.pendingCardIds[0])).toBe(String(first[0]!.id));
  });

  it('walks a multi-card lesson through the repeat queue without skipping a word', async () => {
    // Three words, all answered wrongly first, then corrected one by one.
    // Every word must come back exactly once and the section must end only
    // after the last one was said correctly.
    await Vocabulary.create([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'বই',
        german: 'Buch',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'bookh',
        exampleSentence: 'Das Buch ist neu.',
        exampleBangla: 'বইটি নতুন।',
      },
      {
        bangla: 'রাস্তা',
        german: 'Straße',
        article: 'die',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'SHTRAH-seh',
        exampleSentence: 'Die Straße ist lang.',
        exampleBangla: 'রাস্তাটি লম্বা।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-multi' },
      mode: 'speak',
      level: 'A1',
      topic: 'Food & Drinks',
      count: 3,
    });

    const session = await Session.findById(started.sessionId).lean();
    const ids = session!.cardIds.map(String);
    expect(ids).toHaveLength(3);

    // Every card is answered wrongly, so all three are queued for a repeat.
    for (let index = 0; index < 3; index += 1) {
      const result = await submitAnswer(
        started.sessionId,
        { field: 'anonymousId', value: 'anon-multi' },
        'Banane',
        index,
      );
      expect(result.verdict).toBe('incorrect');
      expect(result.remainingWrongCount).toBe(index + 1);
      expect(result.completed).toBe(false);
    }

    const afterWrong = await Session.findById(started.sessionId).lean();
    expect(afterWrong?.pendingCardIds).toHaveLength(3);
    expect(afterWrong?.currentIndex).toBe(3);

    // The three words come back in the order they were queued. The server
    // reports the index of the next card, so the journey follows it.
    let cardIndex = 3;
    for (let index = 0; index < 3; index += 1) {
      const card = await getVocabularyByIds([ids[index]!]);
      const word = `${card[0]!.article} ${card[0]!.german}`;

      const result = await submitAnswer(
        started.sessionId,
        { field: 'anonymousId', value: 'anon-multi' },
        word,
        cardIndex,
      );

      expect(result.verdict).toBe('correct');
      expect(result.remainingWrongCount).toBe(2 - index);
      // The section ends with the last word.
      expect(result.completed).toBe(index === 2);

      if (result.nextCard) {
        cardIndex = result.nextCard.index;
      }
    }

    const stored = await Session.findById(started.sessionId).lean();
    expect(unsolvedPendingCount(stored!)).toBe(0);
    expect(stored?.status).toBe('completed');
    // Every word was answered wrongly once and correctly once.
    expect(stored?.correctCount).toBe(3);
    expect(stored?.incorrectCount).toBe(3);
  });

  it('keeps the section open while a wrong word is still on the repeat list', async () => {
    // Two words: the first is answered wrongly, the second correctly. The
    // first word has to come back, and the section may only end once it was
    // said correctly.
    await Vocabulary.create([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'বই',
        german: 'Buch',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'bookh',
        exampleSentence: 'Das Buch ist neu.',
        exampleBangla: 'বইটি নতুন।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-mixed' },
      mode: 'speak',
      level: 'A1',
      topic: 'Food & Drinks',
      count: 2,
    });

    const session = await Session.findById(started.sessionId).lean();
    const ids = session!.cardIds.map(String);

    // The first word is answered wrongly.
    const wrong = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-mixed' },
      'Banane',
      0,
    );
    expect(wrong.verdict).toBe('incorrect');
    expect(wrong.remainingWrongCount).toBe(1);
    expect(wrong.completed).toBe(false);

    // The second word is answered correctly.
    const second = await getVocabularyByIds([ids[1]!]);
    const secondWord = `${second[0]!.article} ${second[0]!.german}`;
    const correct = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-mixed' },
      secondWord,
      1,
    );
    expect(correct.verdict).toBe('correct');
    // The wrong word is still waiting, so the section is not over.
    expect(correct.remainingWrongCount).toBe(1);
    expect(correct.completed).toBe(false);

    // The first word comes back and ends the section once it is correct.
    const first = await getVocabularyByIds([ids[0]!]);
    const firstWord = `${first[0]!.article} ${first[0]!.german}`;
    const last = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-mixed' },
      firstWord,
      correct.nextCard!.index,
    );
    expect(last.verdict).toBe('correct');
    expect(last.remainingWrongCount).toBe(0);
    expect(last.completed).toBe(true);

    const stored = await Session.findById(started.sessionId).lean();
    expect(stored?.status).toBe('completed');
    expect(unsolvedPendingCount(stored!)).toBe(0);
    // One word was answered wrongly once and correctly once, the other only
    // correctly.
    expect(stored?.correctCount).toBe(2);
    expect(stored?.incorrectCount).toBe(1);
  });

  it('never runs out of cards while a wrong word is still waiting', async () => {
    // A word that is answered wrongly in the pending region has to come back
    // again. The lesson must not walk past the end of the queue and leave the
    // learner without a card.
    await Vocabulary.create([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'বই',
        german: 'Buch',
        article: 'das',
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'bookh',
        exampleSentence: 'Das Buch ist neu.',
        exampleBangla: 'বইটি নতুন।',
      },
    ]);

    const started = await startSession({
      owner: { field: 'anonymousId', value: 'anon-wrap' },
      mode: 'speak',
      level: 'A1',
      topic: 'Food & Drinks',
      count: 2,
    });

    const session = await Session.findById(started.sessionId).lean();
    const ids = session!.cardIds.map(String);

    // Both words are answered wrongly, so both are waiting to come back.
    const first = await submitAnswer(started.sessionId, { field: 'anonymousId', value: 'anon-wrap' }, 'Banane', 0);
    expect(first.remainingWrongCount).toBe(1);
    expect(first.completed).toBe(false);

    const second = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-wrap' },
      'Apfel',
      1,
    );
    expect(second.remainingWrongCount).toBe(2);
    expect(second.completed).toBe(false);

    // The first word comes back in the pending region and is answered
    // correctly.
    const firstWord = await getVocabularyByIds([ids[0]!]);
    const correct = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-wrap' },
      `${firstWord[0]!.article} ${firstWord[0]!.german}`,
      2,
    );
    expect(correct.verdict).toBe('correct');
    expect(correct.remainingWrongCount).toBe(1);
    expect(correct.completed).toBe(false);
    // There is always a next card while a word is waiting.
    expect(correct.nextCard).toBeDefined();

    // The second word comes back and is answered correctly. The section ends.
    const secondWord = await getVocabularyByIds([ids[1]!]);
    const last = await submitAnswer(
      started.sessionId,
      { field: 'anonymousId', value: 'anon-wrap' },
      `${secondWord[0]!.article} ${secondWord[0]!.german}`,
      correct.nextCard!.index,
    );
    expect(last.verdict).toBe('correct');
    expect(last.remainingWrongCount).toBe(0);
    expect(last.completed).toBe(true);
    expect(last.nextCard).toBeUndefined();

    const stored = await Session.findById(started.sessionId).lean();
    expect(stored?.status).toBe('completed');
    expect(unsolvedPendingCount(stored!)).toBe(0);
  });




  it('fetches vocabulary items by id in the given order', async () => {
    await upsertVocabulary([
      {
        bangla: 'পানি',
        german: 'Wasser',
        article: 'das',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'VA-ser',
        exampleSentence: 'Das Wasser ist klar.',
        exampleBangla: 'পানি পরিষ্কার।',
      },
      {
        bangla: 'চা',
        german: 'Tee',
        article: 'der',
        alternatives: [],
        partOfSpeech: 'noun',
        requireArticle: true,
        level: 'A1',
        topic: 'Food & Drinks',
        pronunciation: 'TEH',
        exampleSentence: 'Der Tee ist heiß.',
        exampleBangla: 'চা গরম।',
      },
    ]);

    const all = await Vocabulary.find({}).lean();
    const ids = all.map((doc) => String(doc._id)).reverse();

    const items = await getVocabularyByIds(ids);
    expect(items.map((item) => item.german)).toEqual(['Tee', 'Wasser']);
  });
});

/**
 * The pending cards that still have to be said correctly.
 *
 * The pending slots keep their place for the whole lesson, so a solved word
 * stays in the list and is marked as solved.
 */
function unsolvedPendingCount(session: {
  pendingCardIds?: unknown[];
  pendingSolvedSlots?: number[];
}): number {
  const solved = new Set((session.pendingSolvedSlots ?? []).map(Number));
  return (session.pendingCardIds ?? []).filter(
    (_, slot) => !solved.has(slot),
  ).length;
}
