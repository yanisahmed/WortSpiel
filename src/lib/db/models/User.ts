import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

/**
 * A registered learner.
 *
 * The MVP identifies learners by an anonymous session id. A registered learner
 * is identified by their user id instead, and every session, progress row and
 * profile setting belongs to it.
 *
 * `passwordHash` is optional on purpose: a learner who signed in with a
 * social provider never has a local password.
 *
 * Indexes:
 * - unique `{ email }` — one account per address, case-insensitively.
 * - `{ provider, providerId }` — used to look up a social account.
 */
const userSchema = new Schema(
  {
    email: {
      type: String,
      required: false,
      sparse: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, trim: true, default: '' },
    image: { type: String },
    /**
     * The bcrypt hash of the password. It is never selected by default, so a
     * query that forgets to ask for it cannot leak it by accident.
     */
    passwordHash: { type: String, select: false },
    /**
     * Which sign-in method created the account.
     *
     * `email` is a local account with a password. `google` and `facebook` are
     * social accounts that carry the provider's own user id.
     */
    provider: {
      type: String,
      enum: ['email', 'google', 'facebook'],
      default: 'email',
      index: true,
    },
    /** The identifier the social provider gave for this account. */
    providerId: { type: String },
    /**
     * The number of times the learner has signed in on this account.
     *
     * The value is written into every session token. Signing out bumps it,
     * which makes every token that was handed out before the sign-out
     * invalid — clearing the cookie alone would leave a copied token usable.
     */
    sessionVersion: { type: Number, default: 0 },
    /**
     * The anonymous ids this learner used before signing up.
     *
     * The progress of an anonymous learner is claimed by the account on sign
     * in, so nothing is lost when the learner finally registers.
     */
    anonymousIds: { type: [String], default: [] },
    /**
     * The learner's own settings.
     *
     * Everything here lives in the database, so it follows the learner to any
     * device they sign in from.
     */
    profile: {
      /** The level the learner is currently working on. */
      currentLevel: {
        type: String,
        enum: ['A1', 'A2', 'B1'],
        default: 'A1',
      },
      /** The topic the learner last practised. */
      preferredTopic: { type: String, default: '' },
      /** Whether the learner wants to see the Bangla prompt. */
      showBanglaHint: { type: Boolean, default: true },
      /** Whether the browser may listen through the microphone. */
      voiceEnabled: { type: Boolean, default: true },
      /** The interface theme. */
      theme: {
        type: String,
        enum: ['system', 'light', 'dark'],
        default: 'system',
      },
      /** How many words a lesson holds. */
      dailyGoal: { type: Number, default: 20, min: 5, max: 60 },
    },
  },
  { timestamps: true },
);

userSchema.index({ provider: 1, providerId: 1 });

export type UserDocument = InferSchemaType<typeof userSchema>;

/**
 * The shape of a user without the password hash.
 *
 * This is what the API returns and what the client stores, so the hash can
 * never leak into a response.
 */
export type PublicUser = {
  id: string;
  email: string | null;
  name: string;
  image?: string;
  provider: 'email' | 'google' | 'facebook';
  profile: {
    currentLevel: 'A1' | 'A2' | 'B1';
    preferredTopic: string;
    showBanglaHint: boolean;
    voiceEnabled: boolean;
    theme: 'system' | 'light' | 'dark';
    dailyGoal: number;
  };
  createdAt?: Date;
};

export const User: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>('User', userSchema);
