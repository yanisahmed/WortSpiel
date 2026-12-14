import { writeFileSync } from 'node:fs';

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
import { TOPICS } from '../src/data/vocabulary/topics';
import type { VocabularySeed } from '../src/data/vocabulary/types';
import type { Level } from '../src/lib/types/vocabulary';

/**
 * Check the new vocabulary files against the existing dataset.
 *
 * Usage: npx tsx scripts/check-new-vocabulary.ts
 */

async function main() {
const lines: string[] = [];
const problems: string[] = [];

// The dataset as it stood before the new files were added.
const BASELINE: VocabularySeed[] = [
  ...A1_VOCABULARY,
  ...A1_VOCABULARY_EXTRA,
  ...A2_VOCABULARY,
  ...A2_VOCABULARY_EXTRA,
  ...B1_VOCABULARY,
  ...B1_VOCABULARY_EXTRA,
];

// The German words and the Bangla meanings already in the dataset.
const germanByLevel = new Map<Level, Set<string>>();
const banglaByLevel = new Map<Level, Set<string>>();
// The (bangla, german) pairs across all levels, for the MongoDB index.
const pairs = new Set<string>();

for (const level of ['A1', 'A2', 'B1'] as Level[]) {
  germanByLevel.set(level, new Set());
  banglaByLevel.set(level, new Set());
}

for (const item of BASELINE) {
  germanByLevel.get(item.level)!.add(item.german.trim().toLowerCase());
  banglaByLevel.get(item.level)!.add(item.bangla.trim());
  pairs.add(`${item.bangla.trim()}|${item.german.trim()}`);
}

const newItems: { level: Level; items: VocabularySeed[] }[] = [];
newItems.push({ level: 'A1', items: A1_VOCABULARY_EXTRA_2 });
newItems.push({ level: 'A2', items: A2_VOCABULARY_EXTRA_2 });
newItems.push({ level: 'B1', items: B1_VOCABULARY_EXTRA_2 });

// --- Checks on the new entries ---
for (const { level, items } of newItems) {
  lines.push(`${level}: ${items.length} new entries`);

  const german = germanByLevel.get(level)!;
  const bangla = banglaByLevel.get(level)!;

  const seenGerman = new Set<string>();
  const seenBangla = new Set<string>();

  for (const item of items) {
    const g = item.german.trim().toLowerCase();
    const b = item.bangla.trim();

    if (german.has(g)) {
      problems.push(`[${level}] German word already in the level: ${item.german}`);
    }
    if (seenGerman.has(g)) {
      problems.push(`[${level}] German word repeated in the new file: ${item.german}`);
    }
    if (bangla.has(b)) {
      problems.push(`[${level}] Bangla meaning already in the level: ${item.bangla} (${item.german})`);
    }
    if (seenBangla.has(b)) {
      problems.push(`[${level}] Bangla meaning repeated in the new file: ${item.bangla}`);
    }
    if (pairs.has(`${b}|${item.german.trim()}`)) {
      problems.push(`[${level}] (bangla, german) pair exists across levels: ${item.bangla} / ${item.german}`);
    }

    seenGerman.add(g);
    seenBangla.add(b);
    pairs.add(`${b}|${item.german.trim()}`);

    if (!TOPICS.includes(item.topic as (typeof TOPICS)[number])) {
      problems.push(`[${level}] Unknown topic: ${item.topic}`);
    }
    if (item.level !== level) {
      problems.push(`[${level}] Level mismatch on "${item.german}": ${item.level}`);
    }
    if (item.partOfSpeech === 'noun') {
      if (!item.article) {
        problems.push(`[${level}] Noun without an article: ${item.german}`);
      }
      if (item.requireArticle !== true) {
        problems.push(`[${level}] Noun without requireArticle: ${item.german}`);
      }
    } else {
      if (item.article) {
        problems.push(`[${level}] Non-noun with an article: ${item.german}`);
      }
      if (item.requireArticle) {
        problems.push(`[${level}] Non-noun with requireArticle: ${item.german}`);
      }
    }
    if (!item.exampleSentence?.trim()) {
      problems.push(`[${level}] Missing example sentence: ${item.german}`);
    }
    if (!item.exampleBangla?.trim()) {
      problems.push(`[${level}] Missing Bangla example: ${item.german}`);
    }
    if (!item.pronunciation?.trim()) {
      problems.push(`[${level}] Missing pronunciation: ${item.german}`);
    }
  }

  // Every topic must be covered.
  const topics = new Set(items.map((i) => i.topic));
  for (const topic of TOPICS) {
    if (!topics.has(topic)) {
      problems.push(`[${level}] Topic not covered by the new file: ${topic}`);
    }
  }
}

// --- The totals after the change ---
lines.push('');
for (const level of ['A1', 'A2', 'B1'] as Level[]) {
  const existing = BASELINE.filter((i) => i.level === level).length;
  const added = newItems.find((n) => n.level === level)?.items.length ?? 0;
  lines.push(`${level}: ${existing} + ${added} = ${existing + added}`);
}
const grandTotal =
  BASELINE.length +
  newItems.reduce((sum, n) => sum + n.items.length, 0);
lines.push(`Total: ${grandTotal}`);

lines.push('');
lines.push(problems.length === 0 ? 'No problems found.' : `PROBLEMS (${problems.length}):`);
for (const problem of problems) {
  lines.push(`  ${problem}`);
}

const output = lines.join('\n');
writeFileSync('check-new-vocabulary.txt', output, 'utf8');
console.log(output);
process.exit(problems.length === 0 ? 0 : 1);
}

void main();
