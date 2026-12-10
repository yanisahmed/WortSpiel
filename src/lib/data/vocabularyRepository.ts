import 'server-only';

import { connectToDatabase } from '@/lib/db/connect';
import { Vocabulary } from '@/lib/db/models/Vocabulary';
import type { Level, VocabularyItem } from '@/lib/types/vocabulary';

import { ALL_VOCABULARY } from '@/data/vocabulary/index';
import type { VocabularySeed } from '@/data/vocabulary/types';

/** Options for building a lesson queue. */
export type LessonQueueOptions = {
  level: Level;
  topic?: string;
  count: number;
};

/**
 * Convert a Mongoose document into the plain object the app works with.
 */
export function toVocabularyItem(doc: {
  _id: unknown;
  bangla: string;
  german: string;
  article?: string;
  alternatives?: string[];
  partOfSpeech: VocabularyItem['partOfSpeech'];
  requireArticle: boolean;
  exampleSentence?: string;
  exampleBangla?: string;
  pronunciation?: string;
  audioUrl?: string;
  level: Level;
  topic: string;
  tags?: string[];
  active: boolean;
}): VocabularyItem {
  return {
    id: String(doc._id),
    bangla: doc.bangla,
    german: doc.german,
    article: doc.article as VocabularyItem['article'],
    alternatives: doc.alternatives ?? [],
    partOfSpeech: doc.partOfSpeech,
    requireArticle: doc.requireArticle,
    exampleSentence: doc.exampleSentence,
    exampleBangla: doc.exampleBangla,
    pronunciation: doc.pronunciation,
    audioUrl: doc.audioUrl,
    level: doc.level,
    topic: doc.topic,
    tags: doc.tags ?? [],
    active: doc.active,
  };
}

/**
 * Fetch active vocabulary items for a level, optionally restricted to a topic.
 *
 * Items are shuffled so each lesson feels different, and only active
 * documents are ever returned to the learner.
 */
export async function getLessonQueue(
  options: LessonQueueOptions,
): Promise<VocabularyItem[]> {
  await connectToDatabase();

  const filter: Record<string, unknown> = {
    level: options.level,
    active: true,
  };
  if (options.topic) {
    filter.topic = options.topic;
  }

  const docs = (await Vocabulary.find(filter).lean()) as unknown as Array<
    Parameters<typeof toVocabularyItem>[0]
  >;

  const items = docs.map((doc) => toVocabularyItem(doc));
  return shuffle(items).slice(0, options.count);
}

/** Fetch vocabulary items by their ids, preserving the given order. */
export async function getVocabularyByIds(
  ids: string[],
): Promise<VocabularyItem[]> {
  if (ids.length === 0) {
    return [];
  }

  await connectToDatabase();
  const docs = (await Vocabulary.find({ _id: { $in: ids }, active: true }).lean()) as unknown as Array<
    Parameters<typeof toVocabularyItem>[0]
  >;

  const byId = new Map(
    docs.map((doc) => [String(doc._id), toVocabularyItem(doc)]),
  );

  return ids
    .map((id) => byId.get(id))
    .filter((item): item is VocabularyItem => item !== undefined);
}

/** Fetch a single vocabulary item by id. */
export async function getVocabularyById(
  id: string,
): Promise<VocabularyItem | null> {
  await connectToDatabase();
  const doc = (await Vocabulary.findById(id).lean()) as unknown as
    | Parameters<typeof toVocabularyItem>[0]
    | null;
  if (!doc) {
    return null;
  }
  return toVocabularyItem(doc);
}

/** Count the active vocabulary items per level. */
export async function getVocabularyCounts(): Promise<Record<Level, number>> {
  await connectToDatabase();

  const counts = { A1: 0, A2: 0, B1: 0 };
  const rows = await Vocabulary.aggregate<{ _id: Level; count: number }>([
    { $match: { active: true } },
    { $group: { _id: '$level', count: { $sum: 1 } } },
  ]);

  for (const row of rows) {
    if (row._id in counts) {
      counts[row._id] = row.count;
    }
  }

  return counts;
}

/** Count the active vocabulary items for a level and topic combination. */
export async function getTopicCount(
  level: Level,
  topic: string,
): Promise<number> {
  await connectToDatabase();
  return Vocabulary.countDocuments({ level, topic, active: true });
}

/**
 * Count the active vocabulary items per topic for a level.
 *
 * The dashboard uses this to show how many words a topic holds, so a topic
 * with too few words for a full lesson can be flagged.
 */
export async function getTopicCounts(
  level: Level,
): Promise<Record<string, number>> {
  await connectToDatabase();

  const rows = await Vocabulary.aggregate<{ _id: string; count: number }>([
    { $match: { level, active: true } },
    { $group: { _id: '$topic', count: { $sum: 1 } } },
  ]);

  const counts: Record<string, number> = {};
  for (const row of rows) {
    counts[row._id] = row.count;
  }

  return counts;
}

/**
 * Insert or update every seed record.
 *
 * The upsert key is `level + topic + bangla`, which makes repeated seeding
 * safe and lets the dataset be extended over time.
 */
export async function upsertVocabulary(
  seeds: VocabularySeed[] = ALL_VOCABULARY,
): Promise<{ upserted: number }> {
  await connectToDatabase();

  const operations = seeds.map((seed) => ({
    updateOne: {
      filter: {
        level: seed.level,
        topic: seed.topic,
        bangla: seed.bangla.trim(),
      },
      update: {
        $set: {
          german: seed.german.trim(),
          article: seed.article,
          alternatives: seed.alternatives ?? [],
          partOfSpeech: seed.partOfSpeech,
          requireArticle: seed.requireArticle ?? false,
          exampleSentence: seed.exampleSentence,
          exampleBangla: seed.exampleBangla,
          pronunciation: seed.pronunciation,
          audioUrl: seed.audioUrl,
          tags: seed.tags ?? [],
          active: true,
        },
      },
      upsert: true,
    },
  }));

  const result = await Vocabulary.bulkWrite(operations, { ordered: false });
  return { upserted: result.upsertedCount };
}

/**
 * Fisher-Yates shuffle.
 */
export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = copy[i] as T;
    const b = copy[j] as T;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}
