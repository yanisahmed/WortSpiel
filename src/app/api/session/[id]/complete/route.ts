import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { completeSession } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

/**
 * Mark a session as completed.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const anonymousId = request.headers.get(ANONYMOUS_ID_HEADER);

  if (!anonymousId) {
    return NextResponse.json(
      { error: 'Missing anonymous session id.' },
      { status: 400 },
    );
  }

  const { id } = await context.params;

  try {
    await completeSession(id, anonymousId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to complete session:', error);
    return NextResponse.json(
      { error: 'Could not complete the session.' },
      { status: 500 },
    );
  }
}
