import 'server-only';

import bcrypt from 'bcryptjs';

/**
 * Password hashing.
 *
 * bcrypt keeps the salt in the hash itself, so the stored value is enough to
 * verify a password later. The cost factor is deliberately modest so the
 * development and test runs stay quick; it can be raised for production.
 */

/** The bcrypt cost factor. */
const SALT_ROUNDS = 10;

/**
 * Hash a plain password.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Check a plain password against a stored hash.
 *
 * A missing hash means the account has no password — for example a learner
 * who signed in with a social provider — so the check fails instead of
 * throwing.
 */
export async function verifyPassword(
  password: string,
  hash: string | undefined | null,
): Promise<boolean> {
  if (!hash) {
    return false;
  }

  return bcrypt.compare(password, hash);
}

/**
 * Whether a password is strong enough to be stored.
 *
 * The rules are the ones a learner can actually meet: at least eight
 * characters with a letter and a digit.
 */
export function isPasswordStrongEnough(password: string): boolean {
  if (password.length < 8) {
    return false;
  }

  return /[a-zA-Z]/.test(password) && /\d/.test(password);
}
