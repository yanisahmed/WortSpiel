/** CEFR levels supported by the MVP. */
export type Level = 'A1' | 'A2' | 'B1';

export const LEVELS: readonly Level[] = ['A1', 'A2', 'B1'] as const;

/** German definite articles. */
export type Article = 'der' | 'die' | 'das';

export const ARTICLES: readonly Article[] = ['der', 'die', 'das'] as const;

/** Grammatical category of a vocabulary item. */
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'phrase'
  | 'number';

/**
 * A vocabulary item as stored in the database and consumed by the app.
 *
 * `requireArticle` is per-word: when true the learner must say the article
 * with the noun ("der Wasser"); when false the bare noun is accepted too.
 */
export type VocabularyItem = {
  id: string;
  bangla: string;
  german: string;
  article?: Article;
  alternatives: string[];
  partOfSpeech: PartOfSpeech;
  requireArticle: boolean;
  exampleSentence?: string;
  exampleBangla?: string;
  pronunciation?: string;
  audioUrl?: string;
  level: Level;
  topic: string;
  tags: string[];
  active: boolean;
};

/** The subset of a vocabulary item exposed on a flashcard before answering. */
export type CardPayload = {
  id: string;
  bangla: string;
  level: Level;
  topic: string;
  partOfSpeech: PartOfSpeech;
  /** Article shown only when the learner has enabled the article hint. */
  articleHint?: Article;
  index: number;
  total: number;
};

/** The answer details revealed after a verdict (wrong answer or reveal). */
export type AnswerReveal = {
  german: string;
  article?: Article;
  pronunciation?: string;
  exampleSentence?: string;
  exampleBangla?: string;
};
