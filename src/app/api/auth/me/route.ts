import { NextResponse } from 'next/server';

import { readIdentity, getPublicUser } from '@/lib/auth/identity';

export const runtime = 'nodejs';

/**
 * Return the learner behind the current request.
 *
 * The client uses it on start-up to find out whether somebody is signed in,
 * and the profile page uses it to show the stored settings.
 */
export async function GET(request: Request) {
  try {
    const identity = await readIdentity(request);

    if (identity.userId) {
      const user = await getPublicUser(identity.userId);

      if (!user) {
        // The token is valid but the account is gone.
        return NextResponse.json({ user: null, authenticated: false });
      }

      return NextResponse.json({ user, authenticated: true });
    }

    return NextResponse.json({ user: null, authenticated: false });
  } catch (error) {
    console.error('Failed to load the current learner:', error);
    return NextResponse.json(
      { error: 'Could not load your account.' },
      { status: 500 },
    );
  }
}
