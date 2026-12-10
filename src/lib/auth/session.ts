import 'server-only';

import { SignJWT, jwtVerify } from 'jose';

/**
 * The signed session token.
 *
 * The token carries the learner's user id. It is signed with a secret from
 * the environment, so a client cannot forge one: the server verifies the
 * signature before it trusts the id inside.
 */

/** How long a session stays valid. */
const SESSION_TTL = '30d';

/** The claims inside the token. */
export type SessionClaims = {
  /** The registered learner's id. */
  userId: string;
  /** The learner's email, used to refresh the cached user. */
  email?: string;
  /**
   * The session version of the account when the token was signed.
   *
   * A token with an older version belongs to a session that has been ended.
   */
  sessionVersion?: number;
};

/**
 * Read the signing secret from the environment.
 *
 * The secret is required outside development, because a missing secret would
 * otherwise let anyone sign a token for any learner.
 */
function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'AUTH_SECRET is not set. Add a long random string to .env.local before deploying.',
      );
    }

    // A development fallback keeps the app usable without setup. It is never
    // accepted in production, where the check above throws.
    return new TextEncoder().encode(
      'wortspiel-development-secret-not-for-production',
    );
  }

  return new TextEncoder().encode(secret);
}

/**
 * Sign a session token for a learner.
 */
export async function createSessionToken(
  claims: SessionClaims,
): Promise<string> {
  return new SignJWT({
    email: claims.email,
    sessionVersion: claims.sessionVersion ?? 0,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setIssuer('wortspiel')
    .setExpirationTime(SESSION_TTL)
    .sign(getSecret());
}

/**
 * Verify a session token and return its claims.
 *
 * Returns null for a token that is missing, malformed, expired or signed with
 * the wrong secret — every one of those means the same thing to the caller:
 * the learner is not signed in.
 */
export async function readSessionToken(
  token: string | undefined | null,
): Promise<SessionClaims | null> {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: 'wortspiel',
    });

    if (!payload.sub) {
      return null;
    }

    return {
      userId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      sessionVersion:
        typeof payload.sessionVersion === 'number'
          ? payload.sessionVersion
          : 0,
    };
  } catch {
    // An invalid token is not an error — it simply means "not signed in".
    return null;
  }
}
