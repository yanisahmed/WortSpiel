import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

import { ARTICLES } from '@/lib/types/vocabulary';

/**
 * Vocabulary document.
 *
 * Indexes:
 * - `{ level, topic, active }` — lesson building.
 * - `{ bangla }` — lookup by the Bangla prompt.
 * - `{ german }` — lookup by the German answer.
 * - text index over german/bangla/tags — admin search.
 */
const vocabularySchema = new Schema(
  {
    bangla: { type: String, required: true, trim: true, index: true },
    german: { type: String, required: true, trim: true, index: true },
    article: { type: String, enum: ARTICLES, required: false },
    alternatives: { type: [String], default: [] },
    partOfSpeech: {
      type: String,
      required: true,
      enum: [
        'noun',
        'verb',
        'adjective',
        'adverb',
        'pronoun',
        'preposition',
        'conjunction',
        'phrase',
        'number',
      ],
    },
    requireArticle: { type: Boolean, default: false },
    exampleSentence: { type: String },
    exampleBangla: { type: String },
    pronunciation: { type: String },
    audioUrl: { type: String },
    level: {
      type: String,
      required: true,
      enum: ['A1', 'A2', 'B1'],
    },
    topic: { type: String, required: true, trim: true },
    tags: { type: [String], default: [] },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

vocabularySchema.index({ level: 1, topic: 1, active: 1 });
vocabularySchema.index({ bangla: 1, german: 1 }, { unique: true });
vocabularySchema.index({ german: 'text', bangla: 'text', tags: 'text' });

export type VocabularyDocument = InferSchemaType<typeof vocabularySchema>;

/**
 * The model is registered once per process; hot reloads reuse the existing
 * registration instead of throwing.
 */
export const Vocabulary: Model<VocabularyDocument> =
  (mongoose.models.Vocabulary as Model<VocabularyDocument> | undefined) ??
  mongoose.model<VocabularyDocument>('Vocabulary', vocabularySchema);
