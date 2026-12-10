import { NextResponse } from 'next/server';
import { z } from 'zod';

import { writeSessionCookie } from '@/lib/auth/cookies';
import {
  registerWithPassword,
  type AuthError,
} from '@/lib/auth/authService';
import { isPasswordStrongEnough } from '@/lib/auth/password';
import { readAnonymousId } from '@/lib/auth/requestHelpers';

export const runtime = 'nodejs';

const signupSchema = z.object({
  name: z.string().max(80).optional(),
  email: z.string().min(1).max(200),
  password: z.string().min(1).max(200),
});

/**
 * The message shown for each kind of failure.
 */
const ERROR_MESSAGES: Record<AuthError, string> = {
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_CREDENTIALS: 'Wrong email or password.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  WEAK_PASSWORD:
    'The password needs at least 8 characters with a letter and a digit.',
  SOCIAL_ACCOUNT_EXISTS: 'This account already exists.',
};

/**
 * Register a new learner and sign them in.
 *
 * The progress of an anonymous learner is claimed by the new account, so
 * nothing they practised before is lost.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please fill in every field.' },
      { status: 400 },
    );
  }

  const { email, password, name } = parsed.data;

  if (!isPasswordStrongEnough(password)) {
    return NextResponse.json(
      { error: ERROR_MESSAGES.WEAK_PASSWORD },
      { status: 400 },
    );
  }

  const result = await registerWithPassword({
    email,
    password,
    name,
    anonymousId: readAnonymousId(request),
  });

  if ('error' in result) {
    return NextResponse.json(
      { error: ERROR_MESSAGES[result.error] },
      { status: 400 },
    );
  }

  await writeSessionCookie(result.token);

  return NextResponse.json({ user: result.user }, { status: 201 });
}
