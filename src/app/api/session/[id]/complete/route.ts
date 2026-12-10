import { NextResponse } from 'next/server';

import { readOwner, missingIdentityResponse } from '@/lib/auth/routeHelpers';
import { completeSession } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

/**
 * Mark a session as completed.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const owner = await readOwner(request);

  if (!owner) {
    return missingIdentityResponse();
  }

  const { id } = await context.params;

  try {
    await completeSession(id, owner);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to complete session:', error);
    return NextResponse.json(
      { error: 'Could not complete the session.' },
      { status: 500 },
    );
  }
}
