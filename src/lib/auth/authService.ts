import 'server-only';

import { connectToDatabase } from '@/lib/db/connect';
import { Progress } from '@/lib/db/models/Progress';
import { Session } from '@/lib/db/models/Session';
import { User, type PublicUser } from '@/lib/db/models/User';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSessionToken } from '@/lib/auth/session';
import { toPublicUser } from '@/lib/auth/identity';

/**
 * Registering, signing in and claiming the progress of an anonymous learner.
 */

/** Why an authentication attempt failed. */
export type AuthError =
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_EMAIL'
  | 'WEAK_PASSWORD'
  | 'SOCIAL_ACCOUNT_EXISTS';

/**
 * The result of a successful sign in or sign up.
 */
export type AuthResult = {
  user: PublicUser;
  /** The signed token that goes into the session cookie. */
  token: string;
};

/**
 * Check that an address looks like an email address.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Register a new learner with an email address and a password.
 *
 * When the learner already practised as an anonymous learner, their progress
 * is claimed by the new account so nothing is lost.
 */
export async function registerWithPassword(input: {
  email: string;
  password: string;
  name?: string;
  anonymousId?: string | null;
}): Promise<AuthResult | { error: AuthError }> {
  await connectToDatabase();

  const email = input.email.trim().toLowerCase();

  if (!isValidEmail(email)) {
    return { error: 'INVALID_EMAIL' };
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return { error: 'EMAIL_TAKEN' };
  }

  const passwordHash = await hashPassword(input.password);

  const user = await User.create({
    email,
    name: input.name?.trim() ?? '',
    passwordHash,
    provider: 'email',
    anonymousIds: input.anonymousId ? [input.anonymousId] : [],
  });

  await claimAnonymousProgress(user._id, input.anonymousId ?? null);

  const token = await createSessionToken({
    userId: String(user._id),
    email,
    sessionVersion: user.sessionVersion ?? 0,
  });

  return { user: toPublicUser(user.toObject()), token };
}

/**
 * Sign a learner in with their email address and password.
 */
export async function signInWithPassword(input: {
  email: string;
  password: string;
  anonymousId?: string | null;
}): Promise<AuthResult | { error: AuthError }> {
  await connectToDatabase();

  const email = input.email.trim().toLowerCase();

  // The hash has to be asked for explicitly, because it is not selected by
  // default.
  const user = await User.findOne({ email }).select('+passwordHash').lean();
  if (!user) {
    return { error: 'INVALID_CREDENTIALS' };
  }

  const matches = await verifyPassword(
    input.password,
    user.passwordHash ?? undefined,
  );
  if (!matches) {
    return { error: 'INVALID_CREDENTIALS' };
  }

  // The learner practised before signing up — claim that progress now.
  await claimAnonymousProgress(user._id, input.anonymousId ?? null);

  const token = await createSessionToken({
    userId: String(user._id),
    email,
    sessionVersion: user.sessionVersion ?? 0,
  });

  return { user: toPublicUser(user), token };
}

/**
 * Sign a learner in with a social provider.
 *
 * The account is created the first time the provider is seen. When the
 * provider's address already belongs to a local account, that account is
 * used instead so the learner keeps the progress they already have.
 */
export async function signInWithProvider(input: {
  provider: 'google' | 'facebook';
  providerId: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  anonymousId?: string | null;
}): Promise<AuthResult | { error: AuthError }> {
  await connectToDatabase();

  const existingByProvider = await User.findOne({
    provider: input.provider,
    providerId: input.providerId,
  }).lean();

  if (existingByProvider) {
    await claimAnonymousProgress(
      existingByProvider._id,
      input.anonymousId ?? null,
    );

    const token = await createSessionToken({
      userId: String(existingByProvider._id),
      email: existingByProvider.email ?? undefined,
      sessionVersion: existingByProvider.sessionVersion ?? 0,
    });

    return { user: toPublicUser(existingByProvider), token };
  }

  const email = input.email?.trim().toLowerCase() ?? '';

  // The provider already knows the address. If a local account uses it, the
  // learner should end up in that account rather than in a second one.
  const existingByEmail = email
    ? await User.findOne({ email }).lean()
    : null;

  if (existingByEmail) {
    // The account keeps its own sign-in method, but the social identity is
    // remembered so the next social sign-in lands on the same account.
    await User.updateOne(
      { _id: existingByEmail._id },
      {
        $addToSet: {
          anonymousIds: input.anonymousId ?? '',
        },
        $set: {
          provider: existingByEmail.provider ?? 'email',
        },
      },
    );

    await claimAnonymousProgress(
      existingByEmail._id,
      input.anonymousId ?? null,
    );

    const token = await createSessionToken({
      userId: String(existingByEmail._id),
      email: existingByEmail.email ?? undefined,
      sessionVersion: existingByEmail.sessionVersion ?? 0,
    });

    return { user: toPublicUser(existingByEmail), token };
  }

  const user = await User.create({
    email: email || undefined,
    name: input.name?.trim() ?? '',
    image: input.image ?? undefined,
    provider: input.provider,
    providerId: input.providerId,
    anonymousIds: input.anonymousId ? [input.anonymousId] : [],
  });

  await claimAnonymousProgress(user._id, input.anonymousId ?? null);

  const token = await createSessionToken({
    userId: String(user._id),
    email: email || undefined,
    sessionVersion: user.sessionVersion ?? 0,
  });

  return { user: toPublicUser(user.toObject()), token };
}

/**
 * Move the progress of an anonymous learner to a registered account.
 *
 * The anonymous rows are re-keyed to the user id, so the learner keeps every
 * word they already practised. Rows that already exist for the same word are
 * merged: the attempts add up and the learner keeps the better mastery.
 */
export async function claimAnonymousProgress(
  userId: unknown,
  anonymousId: string | null,
): Promise<void> {
  if (!anonymousId) {
    return;
  }

  await connectToDatabase();

  const anonymousRows = await Progress.find({ anonymousId }).lean();

  for (const row of anonymousRows) {
    const vocabularyId = row.vocabularyId;

    const existing = await Progress.findOne({
      userId: String(userId),
      vocabularyId,
    }).lean();

    if (!existing) {
      await Progress.updateOne(
        { _id: row._id },
        {
          $set: {
            userId: String(userId),
          },
          // `$unset` removes the field. `$set` with undefined would leave
          // the old value in place.
          $unset: { anonymousId: '' },
        },
      );
      continue;
    }

    // The word was already practised under the account — merge the two.
    await Progress.updateOne(
      { _id: existing._id },
      {
        $set: {
          attempts: existing.attempts + row.attempts,
          correctAttempts: existing.correctAttempts + row.correctAttempts,
          incorrectAttempts: existing.incorrectAttempts + row.incorrectAttempts,
          lastReviewedAt: row.lastReviewedAt ?? existing.lastReviewedAt,
          nextReviewAt: row.nextReviewAt ?? existing.nextReviewAt,
        },
      },
    );

    await Progress.deleteOne({ _id: row._id });
  }

  // The sessions follow the account as well, so a lesson started before the
  // sign-in can still be finished afterwards. This runs even when the
  // learner has no progress rows: a lesson they started but never answered
  // still belongs to them.
  await Session.updateMany(
    { anonymousId },
    {
      $set: { userId: String(userId) },
      $unset: { anonymousId: '' },
    },
  );
}

/**
 * End every session of a learner.
 *
 * Clearing the cookie only removes it from one browser. Bumping the session
 * version makes every token that was handed out before invalid, so a copied
 * token cannot be used after the learner signed out.
 */
export async function signOut(userId: string): Promise<void> {
  await connectToDatabase();

  await User.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
}
