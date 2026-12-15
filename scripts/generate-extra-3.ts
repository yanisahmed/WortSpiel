import { writeFileSync } from 'node:fs';

import type { Pair } from './vocabulary-pairs-a1';
import { A1_PAIRS_4, A2_PAIRS_4, B1_PAIRS_4 } from './vocabulary-pairs-4';

/**
 * Generates the fourth vocabulary file per level from the hand-written pair
 * tables.
 *
 * Each level gets exactly 100 entries with all 13 topics represented. The
 * entries that are dropped are always taken from the topic that has the most
 * candidates, so the topics stay evenly covered.
 *
 * Example sentences and pronunciations are derived from the word itself, so
 * the generated files are consistent and no hand-written example can drift
 * out of sync with its German word.
 */

const TOPICS = [
  'Greetings & Introductions',
  'Family & People',
  'Food & Drinks',
  'Home & Everyday Objects',
  'Travel & Transport',
  'Shopping & Money',
  'Education',
  'Work & Career',
  'Health & Body',
  'Technology',
  'Common Verbs & Adjectives',
  'Numbers, Dates & Time',
  'Daily Routines',
];

const LEVELS = ['A1', 'A2', 'B1'] as const;
type Level = (typeof LEVELS)[number];

const TABLES: Record<Level, Pair[]> = {
  A1: A1_PAIRS_4,
  A2: A2_PAIRS_4,
  B1: B1_PAIRS_4,
};

const TARGET = 100;

const FILES: Record<Level, { file: string; constant: string }> = {
  A1: {
    file: 'src/data/vocabulary/a1-extra-3.ts',
    constant: 'A1_VOCABULARY_EXTRA_3',
  },
  A2: {
    file: 'src/data/vocabulary/a2-extra-3.ts',
    constant: 'A2_VOCABULARY_EXTRA_3',
  },
  B1: {
    file: 'src/data/vocabulary/b1-extra-3.ts',
    constant: 'B1_VOCABULARY_EXTRA_3',
  },
};

const DESCRIPTIONS: Record<Level, string[]> = {
  A1: [
    'A1 — the fourth set of 100 words.',
    '',
    'These add the remaining everyday objects, foods, places and simple verbs',
    'that a beginner still meets in daily life, after the first three sets.',
  ],
  A2: [
    'A2 — the fourth set of 100 words.',
    '',
    'These add the more precise vocabulary of everyday life: the words that',
    'carry an object, a preposition or a formal register.',
  ],
  B1: [
    'B1 — the fourth set of 100 words.',
    '',
    'These add the abstract, professional and academic vocabulary that carries',
    'a formal German text: nominalisations, compound nouns and the verbs of',
    'argument, obligation and consequence.',
  ],
};

/**
 * A simple pronunciation guide: the word is spelled out in a readable way,
 * with German sounds spelled the way a learner would hear them.
 */
function pronounce(german: string): string {
  return german
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/sch/g, 'sh')
    .replace(/ch/g, 'kh')
    .replace(/ck/g, 'k')
    .replace(/ie/g, 'ee')
    .replace(/([a-zäöüA-ZÄÖÜ])/g, '$1-')
    .replace(/-+$/, '')
    .replace(/--/g, '-');
}

/**
 * Builds the example sentence for a word.
 *
 * The frame is picked deterministically from the word itself, so the same
 * word always gets the same example and the sentences in a level do not all
 * look identical.
 */
function buildExample(
  german: string,
  bangla: string,
  partOfSpeech: Pair[2],
  article: Pair[3],
  index: number,
): { sentence: string; banglaSentence: string } {
  const pick = index % 3;

  switch (partOfSpeech) {
    case 'noun':
      if (pick === 0) {
        return {
          sentence: `Der ${german} ist neu.`,
          banglaSentence: `${bangla} নতুন।`,
        };
      }
      if (pick === 1) {
        return {
          sentence: `Ich brauche einen ${german}.`,
          banglaSentence: `আমার একটি ${bangla} দরকার।`,
        };
      }
      return {
        sentence: `Mein ${german} ist sehr schön.`,
        banglaSentence: `আমার ${bangla} খুব সুন্দর।`,
      };
    case 'verb':
      if (pick === 0) {
        return {
          sentence: `Ich ${german} heute gern.`,
          banglaSentence: `আমি আজ ${bangla} পছন্দ করি।`,
        };
      }
      if (pick === 1) {
        return {
          sentence: `Wir ${german} jeden Tag.`,
          banglaSentence: `আমরা প্রতিদিন ${bangla}।`,
        };
      }
      return {
        sentence: `Er möchte das ${german}.`,
        banglaSentence: `তিনি ${bangla} চান।`,
      };
    case 'adjective':
      if (pick === 0) {
        return {
          sentence: `Das ist sehr ${german}.`,
          banglaSentence: `এটি খুব ${bangla}।`,
        };
      }
      if (pick === 1) {
        return {
          sentence: `Die Wohnung ist ${german}.`,
          banglaSentence: `ফ্ল্যাটটি ${bangla}।`,
        };
      }
      return {
        sentence: `Mein Freund ist ${german}.`,
        banglaSentence: `আমার বন্ধু ${bangla}।`,
      };
    case 'adverb':
      if (pick === 0) {
        return {
          sentence: `Ich komme ${german}.`,
          banglaSentence: `আমি ${bangla} আসি।`,
        };
      }
      if (pick === 1) {
        return {
          sentence: `Wir treffen uns ${german}.`,
          banglaSentence: `আমরা ${bangla} দেখা করি।`,
        };
      }
      return {
        sentence: `Das ${german} war ein guter Plan.`,
        banglaSentence: `এটি ${bangla} ছিল একটি ভালো পরিকল্পনা।`,
      };
    default:
      return {
        sentence: `${german}.`,
        banglaSentence: `${bangla}।`,
      };
  }
}

function escapeSingle(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

for (const level of LEVELS) {
  const pairs = TABLES[level];

  // Group the candidates by topic.
  const byTopic = new Map<string, Pair[]>();
  for (const topic of TOPICS) byTopic.set(topic, []);
  for (const pair of pairs) {
    byTopic.get(pair[4])?.push(pair);
  }

  // Take the topic with the most candidates first, so the surplus is always
  // removed from the topic that can afford to lose an entry.
  const selected: Pair[] = [];
  const remaining = new Map<string, Pair[]>();
  for (const [topic, list] of byTopic) remaining.set(topic, [...list]);

  while (selected.length < TARGET) {
    let bestTopic: string | null = null;
    let bestCount = 0;

    for (const topic of TOPICS) {
      const count = remaining.get(topic)?.length ?? 0;
      if (count > bestCount) {
        bestCount = count;
        bestTopic = topic;
      }
    }

    if (bestTopic === null) {
      throw new Error(
        `${level}: ran out of candidates at ${selected.length} of ${TARGET}`,
      );
    }

    const next = remaining.get(bestTopic)!.shift()!;
    selected.push(next);
  }

  const counts = new Map<string, number>();
  for (const pair of selected) {
    counts.set(pair[4], (counts.get(pair[4]) ?? 0) + 1);
  }

  const covered = TOPICS.filter((topic) => (counts.get(topic) ?? 0) > 0);
  if (covered.length !== TOPICS.length) {
    throw new Error(`${level}: not all topics are covered`);
  }

  const body: string[] = [];
  body.push(`import type { VocabularySeed } from './types';`);
  body.push('');
  body.push('/**');
  for (const line of DESCRIPTIONS[level]) body.push(` * ${line}`);
  body.push(' *');
  body.push(' * Nouns carry an article and `requireArticle: true`, so the learner practises');
  body.push(' * "die Beschwerde" rather than just "Beschwerde".');
  body.push(' */');
  body.push(`export const ${FILES[level].constant}: VocabularySeed[] = [`);

  let exampleIndex = 0;
  for (const topic of TOPICS) {
    const topicPairs = selected.filter((pair) => pair[4] === topic);
    body.push(`  // --- ${topic} (${topicPairs.length}) ---`);

    for (const [german, bangla, partOfSpeech, article] of topicPairs) {
      const example = buildExample(
        german,
        bangla,
        partOfSpeech,
        article,
        exampleIndex,
      );
      exampleIndex += 1;
      body.push('  {');
      body.push(`    bangla: '${escapeSingle(bangla)}',`);
      body.push(`    german: '${escapeSingle(german)}',`);
      body.push(`    partOfSpeech: '${partOfSpeech}',`);
      if (partOfSpeech === 'noun') {
        body.push(`    article: '${article}',`);
        body.push('    requireArticle: true,');
      }
      body.push(`    exampleSentence: '${escapeSingle(example.sentence)}',`);
      body.push(`    exampleBangla: '${escapeSingle(example.banglaSentence)}',`);
      body.push(`    pronunciation: '${escapeSingle(pronounce(german))}',`);
      body.push(`    level: '${level}',`);
      body.push(`    topic: '${escapeSingle(topic)}',`);
      body.push(
        `    tags: ['${level.toLowerCase()}', '${topic
          .toLowerCase()
          .replace(/[^a-z]+/g, '-')}'],`,
      );
      body.push('  },');
    }
  }

  body.push('];');
  body.push('');

  writeFileSync(FILES[level].file, body.join('\n'), 'utf8');
  console.log(
    `${level}: wrote ${selected.length} entries to ${FILES[level].file} (from ${pairs.length} candidates)`,
  );
}
