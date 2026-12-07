import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

/**
 * Minimal user record reserved for a future authentication layer.
 *
 * The MVP identifies learners by an anonymous session id; `anonymousIds`
 * keeps the mapping so progress can be claimed after sign-in.
 */
const userSchema = new Schema(
  {
    email: { type: String, required: false, sparse: true, unique: true },
    name: { type: String },
    image: { type: String },
    anonymousIds: { type: [String], default: [] },
  },
  { timestamps: true },
);

export type UserDocument = InferSchemaType<typeof userSchema>;

export const User: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>('User', userSchema);
