import { A1_VOCABULARY } from './a1';
import { A2_VOCABULARY } from './a2';
import { B1_VOCABULARY } from './b1';
import type { Level } from '@/lib/types/vocabulary';

import type { VocabularySeed } from './types';

export { A1_VOCABULARY, A2_VOCABULARY, B1_VOCABULARY };
export type { VocabularySeed };

/** The complete vocabulary dataset, ordered by level. */
export const ALL_VOCABULARY: VocabularySeed[] = [
  ...A1_VOCABULARY,
  ...A2_VOCABULARY,
  ...B1_VOCABULARY,
];

/** Expected number of items per level. */
export const EXPECTED_COUNTS: Record<Level, number> = {
  A1: 100,
  A2: 100,
  B1: 100,
};

/** Vocabulary items grouped by level. */
export function getVocabularyByLevel(level: Level): VocabularySeed[] {
  return ALL_VOCABULARY.filter((item) => item.level === level);
}
