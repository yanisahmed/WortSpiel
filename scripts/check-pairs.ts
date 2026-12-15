import { writeFileSync } from 'node:fs';

/**
 * Reports every collision in the candidate pair tables against the dataset.
 *
 * Usage: npx tsx scripts/check-pairs.ts
 *
 * This exists so the hand-written word lists can be corrected quickly: it
 * names the exact colliding German word and Bangla meaning, per level.
 */
import {
  A1_VOCABULARY,
  A1_VOCABULARY_EXTRA,
  A1_VOCABULARY_EXTRA_2,
  A2_VOCABULARY,
  A2_VOCABULARY_EXTRA,
  A2_VOCABULARY_EXTRA_2,
  B1_VOCABULARY,
  B1_VOCABULARY_EXTRA,
  B1_VOCABULARY_EXTRA_2,
} from '../src/data/vocabulary/index';
import type { Pair } from './vocabulary-pairs-a1';
import { A1_PAIRS_4, A2_PAIRS_4, B1_PAIRS_4 } from './vocabulary-pairs-4';

// Everything that is already in the dataset.
const existing = [
  ...A1_VOCABULARY,
  ...A1_VOCABULARY_EXTRA,
  ...A1_VOCABULARY_EXTRA_2,
  ...A2_VOCABULARY,
  ...A2_VOCABULARY_EXTRA,
  ...A2_VOCABULARY_EXTRA_2,
  ...B1_VOCABULARY,
  ...B1_VOCABULARY_EXTRA,
  ...B1_VOCABULARY_EXTRA_2,
];

const existingGerman = new Set(
  existing.map((i) => i.german.trim().toLowerCase()),
);
const existingBangla = new Set(existing.map((i) => i.bangla.trim()));

// The tables that are checked. Each one must be free of collisions with the
// dataset and with every other table. Only the not-yet-shipped fourth sets
// are checked here; the first three sets are already part of the dataset.
const tables: { level: string; pairs: Pair[] }[] = [
  { level: 'A1-4', pairs: A1_PAIRS_4 },
  { level: 'A2-4', pairs: A2_PAIRS_4 },
  { level: 'B1-4', pairs: B1_PAIRS_4 },
];

const lines: string[] = [];
lines.push(`existing dataset entries: ${existing.length}`);

const problems: string[] = [];
const seenGerman = new Set<string>();
const seenBangla = new Set<string>();

for (const { level, pairs } of tables) {
  const topics = new Set<string>();
  const counts = new Map<string, number>();

  for (const [german, bangla, pos, article, topic] of pairs) {
    const g = german.trim().toLowerCase();
    const b = bangla.trim();

    if (existingGerman.has(g)) problems.push(`[${level}] german in dataset: ${german}`);
    if (existingBangla.has(b)) problems.push(`[${level}] bangla in dataset: ${bangla}`);
    if (seenGerman.has(g)) problems.push(`[${level}] german repeated: ${german}`);
    if (seenBangla.has(b)) problems.push(`[${level}] bangla repeated: ${bangla}`);
    if (pos === 'noun' && !article) problems.push(`[${level}] noun without article: ${german}`);
    if (pos !== 'noun' && article) problems.push(`[${level}] non-noun with article: ${german}`);

    seenGerman.add(g);
    seenBangla.add(b);

    topics.add(topic);
    counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }

  lines.push('');
  lines.push(`${level}: ${pairs.length} pairs, ${topics.size} topics`);
  for (const [topic, count] of [...counts.entries()].sort()) {
    lines.push(`  ${topic}: ${count}`);
  }
}

lines.push('');
lines.push(problems.length === 0 ? 'OK: no collisions.' : `PROBLEMS (${problems.length}):`);
lines.push(...problems.map((problem) => `  ${problem}`));

const report = lines.join('\n');
writeFileSync('check-pairs.txt', report, 'utf8');
console.log(
  problems.length === 0
    ? 'OK: no collisions.'
    : `PROBLEMS (${problems.length}) — see check-pairs.txt`,
);

if (problems.length > 0) {
  process.exitCode = 1;
}
