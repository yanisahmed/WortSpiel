import { ALL_VOCABULARY } from '../src/data/vocabulary/index';
import type { Level } from '../src/lib/types/vocabulary';

/**
 * Print the per-level, per-topic item counts so the dataset can be trimmed
 * to the expected 100 items per level.
 */
function main(): void {
  const levels: Level[] = ['A1', 'A2', 'B1'];

  for (const level of levels) {
    const items = ALL_VOCABULARY.filter((item) => item.level === level);
    const byTopic = new Map<string, number>();

    for (const item of items) {
      byTopic.set(item.topic, (byTopic.get(item.topic) ?? 0) + 1);
    }

    console.log(`\n${level}: ${items.length} items`);
    for (const [topic, count] of [...byTopic.entries()].sort()) {
      console.log(`  ${String(count).padStart(3)}  ${topic}`);
    }
  }
}

main();
