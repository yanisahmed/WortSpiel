import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { getVocabularyByIds } from '@/lib/data/vocabularyRepository';
import { getSession } from '@/lib/session/sessionService';
import { toCardPayload } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

/**
 * Return the current card of a session.
 *
 * The payload deliberately contains no German answer — it is only revealed
 * after the learner has responded.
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

    // The queue holds the original cards followed by the pending ones. The
    // pending slots keep their place for the whole lesson, so the queue is
    // built the same way as in the session service and the positions match.
    const queue = [
      ...session.cardIds.map(String),
      ...(session.pendingCardIds ?? []).map(String),
    ];
    const currentId = queue[session.currentIndex];

    if (!currentId) {
      return NextResponse.json(
        { error: 'This lesson is already finished.' },
        { status: 404 },
      );
    }

    const vocabulary = await getVocabularyByIds([currentId]);
    const current = vocabulary[0];

    if (!current) {
      return NextResponse.json(
        { error: 'The vocabulary for this card is missing.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      card: toCardPayload(current, session.currentIndex, queue.length),
      completed: session.status !== 'active',
    });
  } catch (error) {
    console.error('Failed to load card:', error);
    return NextResponse.json(
      { error: 'Could not load the lesson.' },
      { status: 500 },
    );
  }
}
