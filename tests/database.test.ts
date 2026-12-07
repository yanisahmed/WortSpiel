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
    await startDatabase();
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
      anonymousId: 'anon-1',
      vocabularyId: String(vocabulary._id),
      verdict: 'correct',
    });
    const result = await recordAttempt({
      anonymousId: 'anon-1',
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
      anonymousId: 'anon-1',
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
      anonymousId: 'anon-1',
      vocabularyId: String(vocabulary._id),
      verdict: 'correct',
    });
    await recordAttempt({
      anonymousId: 'anon-2',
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
      anonymousId: 'anon-1',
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
      anonymousId: 'anon-1',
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
      'anon-1',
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
      anonymousId: 'anon-1',
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);

    await submitAnswer(
      started.sessionId,
      'anon-1',
      `${first[0]!.article} ${first[0]!.german}`,
      0,
    );

    // The card index has moved on — the old index is stale.
    await expect(
      submitAnswer(
        started.sessionId,
        'anon-1',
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
      anonymousId: 'anon-1',
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const result = await submitAnswer(
      started.sessionId,
      'anon-1',
      'Banane',
      0,
    );

    expect(result.verdict).toBe('incorrect');
    expect(result.incorrectCount).toBe(1);

    const storedSession = await Session.findById(started.sessionId).lean();
    expect(storedSession?.mistakes).toHaveLength(1);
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
      anonymousId: 'anon-1',
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    const session = await Session.findById(started.sessionId).lean();
    const first = await getVocabularyByIds([String(session?.cardIds[0])]);

    const result = await submitAnswer(
      started.sessionId,
      'anon-1',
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
      anonymousId: 'anon-1',
      mode: 'speak',
      level: 'A1',
      count: 5,
    });

    await expect(
      submitAnswer(started.sessionId, 'anon-2', 'das Wasser', 0),
    ).rejects.toThrow('SESSION_NOT_FOUND');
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
