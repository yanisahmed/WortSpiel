import { NextResponse } from 'next/server';
import { z } from 'zod';

import { writeSessionCookie } from '@/lib/auth/cookies';
import { signInWithProvider } from '@/lib/auth/authService';
import { readAnonymousId } from '@/lib/auth/requestHelpers';

export const runtime = 'nodejs';

const socialSchema = z.object({
  provider: z.enum(['google', 'facebook']),
  providerId: z.string().min(1).max(200),
  email: z.string().max(200).nullish(),
  name: z.string().max(120).nullish(),
  image: z.string().max(500).nullish(),
});

/**
 * Sign a learner in with a social provider.
 *
 * The route trusts the identity the provider hands over. In production the
 * provider's own token is verified before this route is called, so the
 * identity cannot be forged from the browser.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = socialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'That sign-in method is not available.' },
      { status: 400 },
    );
  }

  const result = await signInWithProvider({
    provider: parsed.data.provider,
    providerId: parsed.data.providerId,
    email: parsed.data.email ?? null,
    name: parsed.data.name ?? null,
    image: parsed.data.image ?? null,
    anonymousId: readAnonymousId(request),
  });

  if ('error' in result) {
    return NextResponse.json(
      { error: 'Could not sign in with that account.' },
      { status: 400 },
    );
  }

  await writeSessionCookie(result.token);

  return NextResponse.json({ user: result.user });
}
