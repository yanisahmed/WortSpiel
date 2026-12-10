import { NextResponse } from 'next/server';
import { z } from 'zod';

import { writeSessionCookie } from '@/lib/auth/cookies';
import {
  signInWithPassword,
  type AuthError,
} from '@/lib/auth/authService';
import { readAnonymousId } from '@/lib/auth/requestHelpers';

export const runtime = 'nodejs';

const loginSchema = z.object({
  email: z.string().min(1).max(200),
  password: z.string().min(1).max(200),
});

/**
 * The message shown for each kind of failure.
 *
 * A wrong password and an unknown address give the same message, so the
 * form cannot be used to find out which addresses have an account.
 */
const ERROR_MESSAGES: Record<AuthError, string> = {
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_CREDENTIALS: 'Wrong email or password.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  WEAK_PASSWORD: 'The password needs at least 8 characters with a letter and a digit.',
  SOCIAL_ACCOUNT_EXISTS: 'This account already exists.',
};

/**
 * Sign a learner in with their email address and password.
 *
 * On success the session cookie is written and the learner is returned.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter your email and password.' },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;

  const result = await signInWithPassword({
    email,
    password,
    anonymousId: readAnonymousId(request),
  });

  if ('error' in result) {
    return NextResponse.json(
      { error: ERROR_MESSAGES[result.error] },
      { status: result.error === 'INVALID_CREDENTIALS' ? 401 : 400 },
    );
  }

  await writeSessionCookie(result.token);

  return NextResponse.json({ user: result.user });
}
