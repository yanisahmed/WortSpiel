import { DashboardClient } from '@/components/learning/DashboardClientPage';
import { TOPICS } from '@/data/vocabulary/topics';
import { isDatabaseConfigured } from '@/lib/db/connect';
import {
  getTopicCounts,
  getVocabularyCounts,
} from '@/lib/data/vocabularyRepository';
import type { Level } from '@/lib/types/vocabulary';

export const dynamic = 'force-dynamic';

/**
 * The learning dashboard.
 *
 * The vocabulary counts come from the database when it is reachable; the
 * page still renders when it is not, so the learner can always get to the
 * lesson screen.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: levelParam } = await searchParams;
  const level: Level =
    levelParam === 'A2' || levelParam === 'B1' ? levelParam : 'A1';

  let counts: Partial<Record<Level, number>> = { A1: 0, A2: 0, B1: 0 };
  let topicCounts: Record<string, number> = {};

  if (isDatabaseConfigured()) {
    try {
      counts = await getVocabularyCounts();
      topicCounts = await getTopicCounts(level);
    } catch (error) {
      console.error('Could not load vocabulary counts:', error);
    }
  }

  return (
    <DashboardClient
      topics={[...TOPICS]}
      initialCounts={counts}
      initialTopicCounts={topicCounts}
      initialLevel={level}
    />
  );
}
