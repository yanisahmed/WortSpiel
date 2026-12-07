import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { getSession } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

/**
 * Return the vocabulary ids of the words the learner got wrong.
 */
export async function GET(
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
    const session = await getSession(id, anonymousId);
    if (!session) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404 });
    }

    return NextResponse.json({
      vocabularyIds: session.mistakes.map((mistake) => String(mistake)),
    });
  } catch (error) {
    console.error('Failed to load mistakes:', error);
    return NextResponse.json(
      { error: 'Could not load the mistakes.' },
      { status: 500 },
    );
  }
}
