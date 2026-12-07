import { ALL_VOCABULARY, EXPECTED_COUNTS } from '../src/data/vocabulary/index';
import { TOPICS } from '../src/data/vocabulary/topics';
import type { VocabularySeed } from '../src/data/vocabulary/types';
import type { Level } from '../src/lib/types/vocabulary';

/**
 * A single problem found in the vocabulary dataset.
 */
export type ValidationIssue = {
  level: Level | 'all';
  topic: string;
  bangla: string;
  german: string;
  message: string;
};

/**
 * Validate the vocabulary dataset against the structural rules.
 *
 * The checks are intentionally mechanical — they catch missing fields, article
 * mistakes and duplicates. Content accuracy still needs a human review.
 */
export function validateVocabulary(
  items: VocabularySeed[] = ALL_VOCABULARY,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const topics = new Set<string>(TOPICS);

  const add = (
    item: VocabularySeed,
    message: string,
  ): void => {
    issues.push({
      level: item.level,
      topic: item.topic,
      bangla: item.bangla,
      german: item.german,
      message,
    });
  };

  // --- Per-level counts ---
  for (const [level, expected] of Object.entries(EXPECTED_COUNTS) as [
    Level,
    number,
  ][]) {
    const actual = items.filter((item) => item.level === level).length;
    if (actual !== expected) {
      issues.push({
        level,
        topic: '-',
        bangla: '-',
        german: '-',
        message: `Expected ${expected} items for ${level}, found ${actual}.`,
      });
    }
  }

  // --- Duplicate detection ---
  const seenPairs = new Set<string>();
  const seenBanglaPerLevel = new Map<string, Set<string>>();

  for (const item of items) {
    // Required fields.
    if (!item.bangla?.trim()) {
      add(item, 'Bangla word is missing.');
    }
    if (!item.german?.trim()) {
      add(item, 'German word is missing.');
    }
    if (!item.topic?.trim()) {
      add(item, 'Topic is missing.');
    }

    // Topic must come from the shared taxonomy.
    if (item.topic && !topics.has(item.topic)) {
      add(item, `Unknown topic "${item.topic}".`);
    }

    // Article rules.
    if (item.partOfSpeech === 'noun') {
      if (!item.article) {
        add(item, 'Noun is missing an article.');
      }
      if (item.requireArticle !== true) {
        add(item, 'Noun must set requireArticle to true.');
      }
    } else {
      if (item.article) {
        add(item, 'Only nouns may define an article.');
      }
      if (item.requireArticle) {
        add(item, 'Only nouns may set requireArticle.');
      }
    }

    // Alternative forms must not repeat the primary answer.
    const alternatives = item.alternatives ?? [];
    for (const alternative of alternatives) {
      if (!alternative.trim()) {
        add(item, 'An alternative answer is empty.');
      }
      if (
        alternative.trim().toLowerCase() ===
        item.german.trim().toLowerCase()
      ) {
        add(item, `Alternative "${alternative}" repeats the main answer.`);
      }
    }

    // Duplicate german + bangla pair across the whole dataset.
    const pairKey = `${item.level}|${item.topic}|${item.bangla.trim()}|${item.german.trim()}`;
    if (seenPairs.has(pairKey)) {
      add(item, 'Duplicate vocabulary entry (same level, topic and words).');
    }
    seenPairs.add(pairKey);

    // The same Bangla word may appear in different levels, but not twice in
    // the same level — that would make the answer ambiguous.
    const levelKey = `${item.level}`;
    const banglaSet = seenBanglaPerLevel.get(levelKey) ?? new Set<string>();
    const banglaKey = item.bangla.trim();
    if (banglaSet.has(banglaKey)) {
      add(item, 'The same Bangla word appears twice in this level.');
    }
    banglaSet.add(banglaKey);
    seenBanglaPerLevel.set(levelKey, banglaSet);
  }

  // --- Coverage ---
  const withExample = items.filter((item) => item.exampleSentence?.trim()).length;
  const withBanglaExample = items.filter((item) =>
    item.exampleBangla?.trim(),
  ).length;
  const withPronunciation = items.filter((item) =>
    item.pronunciation?.trim(),
  ).length;

  const exampleRatio = withExample / Math.max(items.length, 1);
  const banglaExampleRatio = withBanglaExample / Math.max(items.length, 1);
  const pronunciationRatio = withPronunciation / Math.max(items.length, 1);

  if (exampleRatio < 0.8) {
    issues.push({
      level: 'all',
      topic: '-',
      bangla: '-',
      german: '-',
      message: `Only ${Math.round(exampleRatio * 100)}% of items have an example sentence (expected at least 80%).`,
    });
  }
  if (banglaExampleRatio < 0.8) {
    issues.push({
      level: 'all',
      topic: '-',
      bangla: '-',
      german: '-',
      message: `Only ${Math.round(banglaExampleRatio * 100)}% of items have a Bangla example translation (expected at least 80%).`,
    });
  }
  if (pronunciationRatio < 0.9) {
    issues.push({
      level: 'all',
      topic: '-',
      bangla: '-',
      german: '-',
      message: `Only ${Math.round(pronunciationRatio * 100)}% of items have a pronunciation guide (expected at least 90%).`,
    });
  }

  // Every topic should be represented on every level.
  for (const [level] of Object.entries(EXPECTED_COUNTS) as [Level, number][]) {
    const levelTopics = new Set(
      items.filter((item) => item.level === level).map((item) => item.topic),
    );
    for (const topic of TOPICS) {
      if (!levelTopics.has(topic)) {
        issues.push({
          level,
          topic,
          bangla: '-',
          german: '-',
          message: `Topic "${topic}" has no items on level ${level}.`,
        });
      }
    }
  }

  return issues;
}

/**
 * CLI entry point for `npm run seed:validate`.
 *
 * Prints a summary and every issue found, then exits with code 1 when the
 * dataset has problems.
 */
function main(): void {
  const summary = summarizeVocabulary();
  const issues = validateVocabulary();

  console.log('Vocabulary dataset');
  console.log('-------------------');
  console.log(`Total items:       ${summary.total}`);
  console.log(
    `By level:          A1 ${summary.byLevel.A1} · A2 ${summary.byLevel.A2} · B1 ${summary.byLevel.B1}`,
  );
  console.log(`Topics used:       ${summary.topics}`);
  console.log(`With example:      ${summary.withExample}`);
  console.log(`With Bangla ex.:   ${summary.withBanglaExample}`);
  console.log(`With pronunciation:${summary.withPronunciation}`);
  console.log('');

  if (issues.length === 0) {
    console.log('No issues found. The dataset is ready to seed.');
    process.exit(0);
  }

  console.log(`Found ${issues.length} issue(s):`);
  for (const issue of issues) {
    console.log(
      `  [${issue.level}/${issue.topic}] ${issue.bangla} → ${issue.german}: ${issue.message}`,
    );
  }
  process.exit(1);
}

// Only run the CLI when this file is executed directly.
if (process.argv[1]?.includes('validate-vocabulary')) {
  main();
}

/** Summary numbers for reporting. */
export function summarizeVocabulary(items: VocabularySeed[] = ALL_VOCABULARY) {
  return {
    total: items.length,
    byLevel: {
      A1: items.filter((item) => item.level === 'A1').length,
      A2: items.filter((item) => item.level === 'A2').length,
      B1: items.filter((item) => item.level === 'B1').length,
    },
    withExample: items.filter((item) => item.exampleSentence?.trim()).length,
    withBanglaExample: items.filter((item) => item.exampleBangla?.trim()).length,
    withPronunciation: items.filter((item) => item.pronunciation?.trim()).length,
    topics: new Set(items.map((item) => item.topic)).size,
  };
}
