import { NextResponse } from 'next/server';
import { z } from 'zod';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { submitAnswer } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

const submitAnswerSchema = z.object({
  transcript: z.string().max(200),
  resultId: z.string().max(120).optional(),
  cardIndex: z.number().int().min(0),
  alternatives: z.array(z.string().max(200)).max(5).optional(),
});

/**
 * Grade an answer for the current card and advance the session.
 *
 * The server is authoritative here: the client never decides whether an
 * answer was correct.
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = submitAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { id } = await context.params;

  try {
    const result = await submitAnswer(
      id,
      anonymousId,
      parsed.data.transcript,
      parsed.data.cardIndex,
      parsed.data.alternatives ?? [],
    );

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      switch (error.message) {
        case 'SESSION_NOT_FOUND':
          return NextResponse.json({ error: 'Session not found.' }, { status: 404 });
        case 'SESSION_NOT_ACTIVE':
          return NextResponse.json(
            { error: 'This session has already finished.' },
            { status: 409 },
          );
        case 'STALE_CARD':
          // The card moved on already — a duplicate submission.
          return NextResponse.json(
            { error: 'This card has already been answered.' },
            { status: 409 },
          );
        case 'CARD_NOT_FOUND':
          return NextResponse.json(
            { error: 'The vocabulary for this card is missing.' },
            { status: 404 },
          );
        default:
          break;
      }
    }

    console.error('Failed to submit answer:', error);
    return NextResponse.json(
      { error: 'Could not check the answer. Please try again.' },
      { status: 500 },
    );
  }
}
