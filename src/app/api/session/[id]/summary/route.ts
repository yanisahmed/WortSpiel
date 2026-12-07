import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { getVocabularyByIds } from '@/lib/data/vocabularyRepository';
import { getSession } from '@/lib/session/sessionService';

export const runtime = 'nodejs';

/**
 * Return the summary data for a finished session.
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

    const mistakeIds = session.mistakes.map((mistake) => String(mistake));
    const vocabulary = await getVocabularyByIds(mistakeIds);

    const mistakes = vocabulary.map((item) => ({
      bangla: item.bangla,
      german: item.german,
      article: item.article,
    }));

    return NextResponse.json({
      sessionId: String(session._id),
      mode: session.mode,
      level: session.level,
      topic: session.topic,
      totalWords: session.totalWords,
      correctCount: session.correctCount,
      incorrectCount: session.incorrectCount,
      accuracy: session.accuracy,
      newWords: session.newWords.length,
      mistakes,
      mistakesFixed: session.mistakesFixed,
    });
  } catch (error) {
    console.error('Failed to load summary:', error);
    return NextResponse.json(
      { error: 'Could not load the summary.' },
      { status: 500 },
    );
  }
}
