import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

/**
 * A practice session.
 *
 * The card queue is snapshotted at creation time so a lesson stays stable
 * even if the vocabulary collection changes mid-session.
 */
const sessionSchema = new Schema(
  {
    /**
     * The anonymous learner the session belongs to.
     *
     * It is optional because a signed-in learner owns the session by their
     * user id instead. Exactly one of the two owners is set on every session.
     */
    anonymousId: { type: String, required: false, index: true },
    /**
     * The registered learner the session belongs to.
     *
     * A signed-in learner owns the session by their user id; an anonymous
     * learner owns it by the anonymous id. Exactly one of the two is set.
     */
    userId: { type: String, required: false, index: true },
    mode: { type: String, enum: ['speak', 'review'], default: 'speak' },
    level: { type: String, enum: ['A1', 'A2', 'B1'], required: false },
    topic: { type: String },
    cardIds: [{ type: Schema.Types.ObjectId, ref: 'Vocabulary' }],
    /**
     * Cards the learner got wrong and still has to say correctly.
     *
     * They are appended to the queue once the original cards are done, so
     * the section ends only when every word was answered correctly at least
     * once.
     */
    pendingCardIds: [{ type: Schema.Types.ObjectId, ref: 'Vocabulary' }],
    /**
     * The positions of the pending cards that were said correctly.
     *
     * The pending list keeps its slots for the whole lesson so the queue
     * positions stay stable. This list records which slots are already
     * solved.
     */
    pendingSolvedSlots: [{ type: Number }],
    currentIndex: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['active', 'completed', 'abandoned'],
      default: 'active',
    },
    totalWords: { type: Number, default: 0, min: 0 },
    correctCount: { type: Number, default: 0, min: 0 },
    incorrectCount: { type: Number, default: 0, min: 0 },
    accuracy: { type: Number, default: 0, min: 0, max: 1 },
    mistakes: [{ type: Schema.Types.ObjectId, ref: 'Vocabulary' }],
    newWords: [{ type: Schema.Types.ObjectId, ref: 'Vocabulary' }],
    mistakesFixed: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, default: () => new Date() },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

sessionSchema.index({ anonymousId: 1, status: 1, createdAt: -1 });
sessionSchema.index({ userId: 1, status: 1, createdAt: -1 });

/**
 * A session always belongs to somebody.
 *
 * Exactly one owner is required so a session can never become unreachable.
 */
sessionSchema.pre('validate', function ensureOneOwner(next) {
  if (!this.anonymousId && !this.userId) {
    next(new Error('A session needs either an anonymous id or a user id.'));
    return;
  }
  next();
});

export type SessionDocument = InferSchemaType<typeof sessionSchema>;

export const Session: Model<SessionDocument> =
  (mongoose.models.Session as Model<SessionDocument> | undefined) ??
  mongoose.model<SessionDocument>('Session', sessionSchema);
