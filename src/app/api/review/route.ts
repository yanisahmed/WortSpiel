import { NextResponse } from 'next/server';
import { z } from 'zod';

import { readOwner, missingIdentityResponse } from '@/lib/auth/routeHelpers';
import { connectToDatabase } from '@/lib/db/connect';
import { getProgressRows } from '@/lib/progress/recorder';
import { getVocabularyByIds } from '@/lib/data/vocabularyRepository';

export const runtime = 'nodejs';

const querySchema = z.object({
  session: z.string().max(64).optional(),
});

/**
 * Return the words the learner still has to review.
 *
 * With a session id the mistakes of that session are returned, otherwise all
 * words the learner has not yet answered correctly.
 */
export async function GET(request: Request) {
  const owner = await readOwner(request);

  if (!owner) {
    return missingIdentityResponse();
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    session: url.searchParams.get('session') ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  try {
    await connectToDatabase();

    let vocabularyIds: string[] = [];

    if (parsed.data.session) {
      const { getSession } = await import('@/lib/session/sessionService');
      const session = await getSession(parsed.data.session, owner);
      vocabularyIds = (session?.mistakes ?? []).map((mistake) => String(mistake));
    } else {
      const rows = await getProgressRows(owner);
      // Every word the learner got wrong at least once and did not answer
      // correctly afterwards is still waiting to be reviewed.
      vocabularyIds = rows
        .filter((row) => row.incorrectAttempts > 0 && row.correctAttempts < row.attempts)
        .map((row) => String(row.vocabularyId));
    }

    const vocabulary = await getVocabularyByIds(vocabularyIds);
    const mistakes = vocabulary.map((item) => ({
      bangla: item.bangla,
      german: item.german,
      article: item.article,
    }));

    return NextResponse.json({ mistakes, vocabularyIds });
  } catch (error) {
    console.error('Failed to load the review words:', error);
    return NextResponse.json(
      { error: 'Could not load the review words.' },
      { status: 500 },
    );
  }
}
