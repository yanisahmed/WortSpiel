import type { Article, Level, PartOfSpeech } from '@/lib/types/vocabulary';

/**
 * The shape of a seed record.
 *
 * Seed files are plain typed data — they contain no logic and are imported
 * by the seed script and the validation script only.
 */
export type VocabularySeed = {
  bangla: string;
  german: string;
  article?: Article;
  alternatives?: string[];
  partOfSpeech: PartOfSpeech;
  requireArticle?: boolean;
  exampleSentence?: string;
  exampleBangla?: string;
  pronunciation?: string;
  audioUrl?: string;
  level: Level;
  topic: string;
  tags?: string[];
};
