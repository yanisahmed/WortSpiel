import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

/**
 * Per-item learning progress.
 *
 * Identity is the anonymous session id in the MVP; `userId` stays optional so
 * real authentication can be added without a data migration.
 *
 * Indexes:
 * - unique `{ anonymousId, vocabularyId }` — one row per learner per word.
 * - `{ anonymousId, masteryStatus }` — dashboard filters.
 * - `{ anonymousId, nextReviewAt }` — words due for review.
 */
const progressSchema = new Schema(
  {
    anonymousId: { type: String, required: true, index: true },
    userId: { type: String, required: false },
    vocabularyId: {
      type: Schema.Types.ObjectId,
      ref: 'Vocabulary',
      required: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    correctAttempts: { type: Number, default: 0, min: 0 },
    incorrectAttempts: { type: Number, default: 0, min: 0 },
    lastReviewedAt: { type: Date },
    nextReviewAt: { type: Date },
    masteryStatus: {
      type: String,
      enum: ['new', 'learning', 'review', 'mastered'],
      default: 'new',
    },
    lastSessionId: { type: Schema.Types.ObjectId, ref: 'Session' },
  },
  { timestamps: true },
);

progressSchema.index({ anonymousId: 1, vocabularyId: 1 }, { unique: true });
progressSchema.index({ anonymousId: 1, masteryStatus: 1 });
progressSchema.index({ anonymousId: 1, nextReviewAt: 1 });

export type ProgressDocument = InferSchemaType<typeof progressSchema>;

export const Progress: Model<ProgressDocument> =
  (mongoose.models.Progress as Model<ProgressDocument> | undefined) ??
  mongoose.model<ProgressDocument>('Progress', progressSchema);
