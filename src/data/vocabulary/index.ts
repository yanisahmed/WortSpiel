import { A1_VOCABULARY } from './a1';
import { A1_VOCABULARY_EXTRA } from './a1-extra';
import { A2_VOCABULARY } from './a2';
import { A2_VOCABULARY_EXTRA } from './a2-extra';
import { B1_VOCABULARY } from './b1';
import { B1_VOCABULARY_EXTRA } from './b1-extra';
import type { Level } from '@/lib/types/vocabulary';

import type { VocabularySeed } from './types';

export {
  A1_VOCABULARY,
  A1_VOCABULARY_EXTRA,
  A2_VOCABULARY,
  A2_VOCABULARY_EXTRA,
  B1_VOCABULARY,
  B1_VOCABULARY_EXTRA,
};
export type { VocabularySeed };

/** The complete vocabulary dataset, ordered by level. */
export const ALL_VOCABULARY: VocabularySeed[] = [
  ...A1_VOCABULARY,
  ...A1_VOCABULARY_EXTRA,
  ...A2_VOCABULARY,
  ...A2_VOCABULARY_EXTRA,
  ...B1_VOCABULARY,
  ...B1_VOCABULARY_EXTRA,
];

/** Expected number of items per level. */
export const EXPECTED_COUNTS: Record<Level, number> = {
  A1: 200,
  A2: 200,
  B1: 200,
};

/**
 * The total number of words in the dataset.
 *
 * It is counted from the data itself, so a badge that shows it can never
 * drift away from the real size of the vocabulary.
 */
export const TOTAL_VOCABULARY_COUNT = ALL_VOCABULARY.length;

/** Vocabulary items grouped by level. */
export function getVocabularyByLevel(level: Level): VocabularySeed[] {
  return ALL_VOCABULARY.filter((item) => item.level === level);
}
