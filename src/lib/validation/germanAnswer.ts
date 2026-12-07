import type { Article } from '@/lib/types/vocabulary';
import type { ValidationResult } from '@/lib/types/session';
import type { VocabularyItem } from '@/lib/types/vocabulary';

import { levenshtein, normalizeAnswer, similarity } from './normalize';

/**
 * Maximum normalized edit distance for a transcript to be treated as a
 * possible recognition error rather than a plain wrong answer.
 *
 * A transcript qualifies when `distance <= 0.34 * length` of the expected
 * form. Short words need proportionally fewer errors to qualify, which is
 * what keeps unrelated one-word answers from being confused.
 */
export const LOW_CONFIDENCE_MAX_DISTANCE_RATIO = 0.34;

/**
 * The similarity floor used when comparing a transcript against the full
 * accepted forms (which may include an article).
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.72;

/**
 * Options that influence how strictly an answer is matched.
 */
export type ValidationOptions = {
  /**
   * Overrides the per-word `requireArticle` flag. When true the article must
   * be present; when false a bare noun is accepted as well.
   */
  requireArticle?: boolean;
  /**
   * When false, a close-but-not-exact transcript is reported as `incorrect`
   * instead of `low_confidence`.
   */
  allowLowConfidence?: boolean;
};

/** The shape the validator needs from a vocabulary item. */
export type ValidatableItem = Pick<
  VocabularyItem,
  'german' | 'alternatives' | 'article' | 'partOfSpeech' | 'requireArticle'
> & { article?: Article };

/**
 * Whether the article must be spoken for this item.
 */
function requireArticleForItem(
  item: ValidatableItem,
  options: ValidationOptions,
): boolean {
  return options.requireArticle ?? item.requireArticle ?? Boolean(item.article);
}

/**
 * Build the list of accepted answer forms for an item.
 *
 * For nouns with an article:
 * - `requireArticle: true`  → only "der Wasser" style forms are accepted.
 * - `requireArticle: false` → both "der Wasser" and "Wasser" are accepted.
 *
 * The bare noun form is always accepted when the item has no article.
 */
export function buildAcceptedForms(
  item: ValidatableItem,
  options: ValidationOptions = {},
): string[] {
  const requireArticle =
    options.requireArticle ?? item.requireArticle ?? Boolean(item.article);

  const bases = [item.german, ...(item.alternatives ?? [])];
  const forms = new Set<string>();

  for (const base of bases) {
    const trimmed = base.trim();
    if (!trimmed) {
      continue;
    }

    const isNoun = item.partOfSpeech === 'noun';
    const alreadyHasArticle = /^(der|die|das)\s+/i.test(trimmed);

    if (isNoun && item.article && !alreadyHasArticle) {
      forms.add(`${item.article} ${trimmed}`);
      if (!requireArticle) {
        forms.add(trimmed);
      }
    } else {
      forms.add(trimmed);
    }
  }

  return [...forms];
}

/**
 * Validate a learner transcript against the expected German answer.
 *
 * Matching is case-insensitive, whitespace-trimmed, Unicode-normalized and
 * insensitive to surrounding punctuation. Umlauts are never stripped.
 */
export function validateAnswer(
  transcript: string,
  item: ValidatableItem,
  options: ValidationOptions = {},
): ValidationResult {
  const acceptedForms = buildAcceptedForms(item, options);
  const normalizedTranscript = normalizeAnswer(transcript);

  if (!normalizedTranscript) {
    return {
      verdict: 'no_speech',
      articleMatched: false,
      similarity: 0,
      acceptedForms,
    };
  }

  let bestMatch: string | undefined;
  let bestSimilarity = 0;
  let articleMatched = false;
  let bestDistanceRatio = Number.POSITIVE_INFINITY;

  /**
   * Compare the transcript against one candidate form and keep the closest.
   */
  const consider = (form: string) => {
    const normalizedForm = normalizeAnswer(form);
    const score = similarity(normalizedTranscript, normalizedForm);
    const distance = levenshtein(normalizedTranscript, normalizedForm);
    const longest = Math.max(
      normalizedTranscript.length,
      normalizedForm.length,
    );
    const ratio = longest === 0 ? 0 : distance / longest;

    if (score > bestSimilarity) {
      bestSimilarity = score;
      bestMatch = form;
    }
    if (ratio < bestDistanceRatio) {
      bestDistanceRatio = ratio;
    }
  };

  for (const form of acceptedForms) {
    consider(form);

    const normalizedForm = normalizeAnswer(form);
    if (normalizedTranscript === normalizedForm) {
      articleMatched = /^(der|die|das)\s+/i.test(form.trim());
      return {
        verdict: 'correct',
        matchedForm: form,
        articleMatched,
        similarity: 1,
        acceptedForms,
      };
    }
  }

  // When the article is required but was omitted, compare against the bare
  // noun as well. A missing article should read as a near miss ("Did you
  // mean…?") rather than a plain wrong answer.
  if (item.article && requireArticleForItem(item, options)) {
    for (const base of [item.german, ...(item.alternatives ?? [])]) {
      consider(base);
    }
  }

  // Not an exact match. A very close transcript is likely a recognition
  // error, so offer a retry instead of declaring the learner wrong.
  const allowLowConfidence = options.allowLowConfidence ?? true;
  const isNearMiss =
    bestSimilarity >= LOW_CONFIDENCE_THRESHOLD ||
    bestDistanceRatio <= LOW_CONFIDENCE_MAX_DISTANCE_RATIO;

  if (allowLowConfidence && isNearMiss) {
    return {
      verdict: 'low_confidence',
      matchedForm: bestMatch,
      articleMatched,
      // Report the similarity of the closest candidate, not of the longest
      // accepted form — otherwise a long article-prefixed alternative dilutes
      // the score and contradicts the distance-based verdict.
      similarity: Math.max(bestSimilarity, 1 - bestDistanceRatio),
      acceptedForms,
    };
  }

  return {
    verdict: 'incorrect',
    articleMatched: false,
    similarity: Math.max(bestSimilarity, 1 - bestDistanceRatio),
    acceptedForms,
  };
}

/**
 * Convenience helper: is the transcript an exact accepted answer?
 */
export function isAcceptedAnswer(
  transcript: string,
  item: ValidatableItem,
  options: ValidationOptions = {},
): boolean {
  return validateAnswer(transcript, item, { ...options, allowLowConfidence: false })
    .verdict === 'correct';
}
