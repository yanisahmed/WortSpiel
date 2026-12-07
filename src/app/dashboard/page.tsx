import { DashboardClient } from '@/components/learning/DashboardClientPage';
import { TOPICS } from '@/data/vocabulary/topics';
import { isDatabaseConfigured } from '@/lib/db/connect';
import { getVocabularyCounts } from '@/lib/data/vocabularyRepository';
import type { Level } from '@/lib/types/vocabulary';

export const dynamic = 'force-dynamic';

/**
 * The learning dashboard.
 *
 * The vocabulary counts come from the database when it is reachable; the
 * page still renders when it is not, so the learner can always get to the
 * lesson screen.
 */
export default async function DashboardPage() {
  let counts: Partial<Record<Level, number>> = { A1: 0, A2: 0, B1: 0 };

  if (isDatabaseConfigured()) {
    try {
      counts = await getVocabularyCounts();
    } catch (error) {
      console.error('Could not load vocabulary counts:', error);
    }
  }

  return (
    <DashboardClient topics={[...TOPICS]} initialCounts={counts} />
  );
}
