import { NextResponse } from 'next/server';
import { z } from 'zod';

import { isDatabaseConfigured } from '@/lib/db/connect';
import { getTopicCounts } from '@/lib/data/vocabularyRepository';

export const runtime = 'nodejs';

const querySchema = z.object({
  level: z.enum(['A1', 'A2', 'B1']).default('A1'),
});

/**
 * Return how many words each topic holds for a level.
 *
 * The dashboard uses this to flag the topics that have too few words for a
 * full lesson.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    level: url.searchParams.get('level') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ topicCounts: {} });
  }

  try {
    const topicCounts = await getTopicCounts(parsed.data.level);
    return NextResponse.json({ topicCounts });
  } catch (error) {
    console.error('Failed to load the topic counts:', error);
    return NextResponse.json(
      { error: 'Could not load the topic counts.' },
      { status: 500 },
    );
  }
}
