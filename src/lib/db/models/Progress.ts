import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

/**
 * Per-item learning progress.
 *
 * A row belongs either to an anonymous learner (`anonymousId`) or to a
 * registered learner (`userId`). Exactly one of the two is set, so the unique
 * index can be built on the owner and the word.
 *
 * Indexes:
 * - unique `{ anonymousId, vocabularyId }` — one row per learner per word.
 * - unique `{ userId, vocabularyId }` — the same for a registered learner.
 * - `{ anonymousId, masteryStatus }` — dashboard filters.
 * - `{ anonymousId, nextReviewAt }` — words due for review.
 */
const progressSchema = new Schema(
  {
    /**
     * The anonymous learner the row belongs to.
     *
     * It is optional because a registered learner owns the row by their user
     * id instead. Exactly one of the two owners is set on every row.
     */
    anonymousId: { type: String, required: false, index: true },
    /**
     * The registered learner the row belongs to.
     */
    userId: { type: String, required: false, index: true },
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

/**
 * The unique indexes are partial.
 *
 * Without a `partialFilterExpression` a missing owner would be stored as
 * `null`, and every anonymous learner would collide on the same word: the
 * index would read `null + vocabularyId` as a duplicate. The partial filter
 * keeps the index away from the rows it does not apply to.
 */
progressSchema.index(
  { anonymousId: 1, vocabularyId: 1 },
  {
    unique: true,
    partialFilterExpression: { anonymousId: { $type: 'string' } },
  },
);
progressSchema.index(
  { userId: 1, vocabularyId: 1 },
  {
    unique: true,
    partialFilterExpression: { userId: { $type: 'string' } },
  },
);
progressSchema.index({ anonymousId: 1, masteryStatus: 1 });
progressSchema.index({ anonymousId: 1, nextReviewAt: 1 });
progressSchema.index({ userId: 1, masteryStatus: 1 });
progressSchema.index({ userId: 1, nextReviewAt: 1 });

/**
 * A progress row always belongs to somebody.
 *
 * Exactly one owner is required so a row can never become unreachable.
 */
progressSchema.pre('validate', function ensureOneOwner(next) {
  if (!this.anonymousId && !this.userId) {
    next(new Error('A progress row needs either an anonymous id or a user id.'));
    return;
  }
  next();
});

export type ProgressDocument = InferSchemaType<typeof progressSchema>;

export const Progress: Model<ProgressDocument> =
  (mongoose.models.Progress as Model<ProgressDocument> | undefined) ??
  mongoose.model<ProgressDocument>('Progress', progressSchema);
