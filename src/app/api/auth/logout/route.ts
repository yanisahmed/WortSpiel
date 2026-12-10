import { NextResponse } from 'next/server';

import { clearSessionCookie } from '@/lib/auth/cookies';
import { readIdentity } from '@/lib/auth/identity';
import { signOut } from '@/lib/auth/authService';

export const runtime = 'nodejs';

/**
 * Sign the learner out.
 *
 * The cookie is removed, and every token that was handed out for this
 * account is invalidated — so a copied token cannot be used after the
 * learner signed out. The progress stays in the database, so signing in
 * again brings the learner back to the same place.
 */
export async function POST(request: Request) {
  const identity = await readIdentity(request);

  if (identity.userId) {
    await signOut(identity.userId);
  }

  await clearSessionCookie();

  return NextResponse.json({ ok: true });
}
