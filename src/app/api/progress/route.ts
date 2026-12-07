import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';
import { connectToDatabase } from '@/lib/db/connect';
import { Session } from '@/lib/db/models/Session';
import { getProgressRows } from '@/lib/progress/recorder';
import { buildDashboardStats } from '@/lib/session/stats';

export const runtime = 'nodejs';

/**
 * Return the dashboard statistics for the anonymous learner.
 */
export async function GET(request: Request) {
  const anonymousId = request.headers.get(ANONYMOUS_ID_HEADER);

  if (!anonymousId) {
    return NextResponse.json(
      { error: 'Missing anonymous session id.' },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();

    const rows = await getProgressRows(anonymousId);
    const sessions = await Session.find({
      anonymousId,
      status: 'completed',
    })
      .sort({ createdAt: -1 })
      .lean();

    // A streak counts consecutive days with at least one completed session.
    const sessionStreak = calculateStreak(
      sessions.map((session) => session.completedAt ?? session.createdAt),
    );

    const stats = buildDashboardStats({
      attempts: rows.reduce((sum, row) => sum + row.attempts, 0),
      correctAttempts: rows.reduce((sum, row) => sum + row.correctAttempts, 0),
      vocabularyIds: rows.map((row) => String(row.vocabularyId)),
      masteryStatuses: rows.map((row) => row.masteryStatus),
      nextReviewDates: rows.map((row) => row.nextReviewAt ?? undefined),
      sessionsCompleted: sessions.length,
      sessionStreak,
    });

    return NextResponse.json(stats);
  } catch (error) {
    console.error('Failed to load progress:', error);
    return NextResponse.json(
      { error: 'Could not load your progress.' },
      { status: 500 },
    );
  }
}

/**
 * Count consecutive days ending today (or yesterday) that have a session.
 */
export function calculateStreak(dates: (Date | undefined)[]): number {
  const validDates = dates
    .filter((date): date is Date => Boolean(date))
    .map((date) => {
      const normalized = new Date(date);
      normalized.setHours(0, 0, 0, 0);
      return normalized.getTime();
    })
    .sort((a, b) => b - a);

  if (validDates.length === 0) {
    return 0;
  }

  const DAY = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const latest = validDates[0] as number;
  // The streak may start today or yesterday.
  if (latest !== today.getTime() && latest !== today.getTime() - DAY) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < validDates.length; i += 1) {
    const previous = validDates[i - 1] as number;
    const current = validDates[i] as number;
    if (previous - current === DAY) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}
