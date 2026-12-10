import 'server-only';

import { connectToDatabase } from '@/lib/db/connect';
import { User, type PublicUser } from '@/lib/db/models/User';
import { readSessionCookie } from '@/lib/auth/cookies';
import { readSessionToken } from '@/lib/auth/session';
import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';

/**
 * Who is making the request.
 *
 * A signed-in learner is identified by their user id and owns their sessions,
 * progress and profile. An anonymous learner is identified by the id in the
 * request header and owns only what they practised in that browser.
 *
 * Both kinds of learner are supported, so the app still works before someone
 * signs up — and the progress of an anonymous learner can be claimed by an
 * account later.
 */
export type Identity = {
  /** The registered learner, when the request carries a valid session. */
  userId: string | null;
  /** The anonymous learner, when the request carries the anonymous header. */
  anonymousId: string | null;
};

/**
 * Read the identity of the current request.
 *
 * The session cookie wins over the anonymous header: a signed-in learner is
 * always the owner of what they touch, even if the browser still holds an
 * anonymous id from an earlier visit.
 */
export async function readIdentity(request: Request): Promise<Identity> {
  const sessionValue = await readSessionCookie();
  const claims = await readSessionToken(sessionValue);

  if (claims) {
    // A token signed before the last sign-out carries an older session
    // version and is no longer valid.
    const version = await readSessionVersion(claims.userId);

    if (version === null || version !== (claims.sessionVersion ?? 0)) {
      return { userId: null, anonymousId: null };
    }

    return { userId: claims.userId, anonymousId: null };
  }

  const anonymousId = request.headers.get(ANONYMOUS_ID_HEADER);
  return {
    userId: null,
    anonymousId: anonymousId && anonymousId.length > 0 ? anonymousId : null,
  };
}

/**
 * The session version of an account.
 *
 * Returns null when the account no longer exists.
 */
async function readSessionVersion(userId: string): Promise<number | null> {
  await connectToDatabase();

  const user = await User.findById(userId)
    .select('sessionVersion')
    .lean();

  if (!user) {
    return null;
  }

  return user.sessionVersion ?? 0;
}

/**
 * The owner key used in the database queries.
 *
 * A signed-in learner is keyed by their user id, an anonymous one by the
 * anonymous id. The key is stored in the `userId` or the `anonymousId`
 * column, depending on which kind of learner it is.
 */
export type OwnerKey = {
  /** The column the owner is stored in. */
  field: 'userId' | 'anonymousId';
  /** The value of that column. */
  value: string;
};

/**
 * Turn an identity into the key that owns its data.
 *
 * Returns null when the request carries no identity at all.
 */
export function toOwnerKey(identity: Identity): OwnerKey | null {
  if (identity.userId) {
    return { field: 'userId', value: identity.userId };
  }

  if (identity.anonymousId) {
    return { field: 'anonymousId', value: identity.anonymousId };
  }

  return null;
}

/**
 * The filter that selects everything one learner owns.
 */
export function ownerFilter(owner: OwnerKey): Record<string, unknown> {
  return { [owner.field]: owner.value };
}

/**
 * Load the public profile of a registered learner.
 */
export async function getPublicUser(userId: string): Promise<PublicUser | null> {
  await connectToDatabase();

  const user = await User.findById(userId).lean();
  if (!user) {
    return null;
  }

  return toPublicUser(user);
}

/**
 * The shape of a user document without the password hash.
 */
type UserLean = {
  _id: unknown;
  email?: string | null;
  name?: string;
  image?: string | null;
  provider?: string;
  createdAt?: Date;
  profile?: {
    currentLevel?: string;
    preferredTopic?: string;
    showBanglaHint?: boolean;
    voiceEnabled?: boolean;
    theme?: string;
    dailyGoal?: number;
  } | null;
};

/**
 * Convert a user document into the shape the client receives.
 */
export function toPublicUser(user: UserLean): PublicUser {
  const profile = user.profile ?? {};

  return {
    id: String(user._id),
    email: user.email ?? null,
    name: user.name ?? '',
    image: user.image ?? undefined,
    provider:
      user.provider === 'google' || user.provider === 'facebook'
        ? user.provider
        : 'email',
    profile: {
      currentLevel:
        profile.currentLevel === 'A2' || profile.currentLevel === 'B1'
          ? profile.currentLevel
          : 'A1',
      preferredTopic: profile.preferredTopic ?? '',
      showBanglaHint: profile.showBanglaHint ?? true,
      voiceEnabled: profile.voiceEnabled ?? true,
      theme:
        profile.theme === 'light' || profile.theme === 'dark'
          ? profile.theme
          : 'system',
      dailyGoal: profile.dailyGoal ?? 20,
    },
    createdAt: user.createdAt,
  };
}
