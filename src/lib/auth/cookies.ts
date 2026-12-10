import 'server-only';

import { cookies } from 'next/headers';

/**
 * The session cookie.
 *
 * The cookie holds a signed token, not the learner's id. The server verifies
 * the signature on every request, so the client cannot pretend to be another
 * learner by writing a different value into it.
 */

/** The name of the session cookie. */
export const SESSION_COOKIE_NAME = 'wortspiel.session';

/**
 * How long the cookie lives, in seconds.
 *
 * It matches the lifetime of the token inside it.
 */
const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/**
 * The options every session cookie is written with.
 *
 * `httpOnly` keeps the token away from scripts, `sameSite: 'lax'` blocks it
 * from being sent along with a cross-site request, and `secure` keeps it off
 * plain http in production.
 */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  maxAge: SESSION_COOKIE_MAX_AGE,
} as const;

/**
 * Read the session cookie of the current request.
 */
export async function readSessionCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value;
}

/**
 * Write the session cookie.
 */
export async function writeSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
}

/**
 * Remove the session cookie.
 */
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, '', { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
}
