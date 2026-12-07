import { NextResponse } from 'next/server';
import { z } from 'zod';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { startSession } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

const createSessionSchema = z.object({
  level: z.enum(['A1', 'A2', 'B1']).default('A1'),
  topic: z.string().max(80).optional(),
  count: z.number().int().min(1).max(60).optional(),
  mode: z.enum(['speak', 'review']).default('speak'),
  vocabularyIds: z.array(z.string().max(64)).max(60).optional(),
});

/**
 * Create a practice session and return the first flashcard.
 */
export async function POST(request: Request) {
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

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const session = await startSession({
      anonymousId,
      mode: parsed.data.mode,
      level: parsed.data.level,
      topic: parsed.data.topic,
      count: parsed.data.count,
      vocabularyIds: parsed.data.vocabularyIds,
    });

    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === 'NO_VOCABULARY') {
      return NextResponse.json(
        {
          error:
            'No vocabulary is available for this selection. Try another topic or seed the database.',
        },
        { status: 404 },
      );
    }

    console.error('Failed to start session:', error);
    return NextResponse.json(
      { error: 'Could not start the session. Please try again.' },
      { status: 500 },
    );
  }
}
