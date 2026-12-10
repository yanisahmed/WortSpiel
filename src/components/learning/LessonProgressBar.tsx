'use client';

import { motion } from 'motion/react';

import type { Level } from '@/lib/types/vocabulary';

/** Props for the lesson progress bar. */
export type LessonProgressBarProps = {
  index: number;
  total: number;
  level: Level;
  topic: string;
};

/**
 * The progress header of the flashcard session.
 *
 * It sits on the navy brand bar, so the text is white and the bar itself is
 * drawn with a translucent white.
 */
export function LessonProgressBar({
  index,
  total,
  level,
  topic,
}: LessonProgressBarProps) {
  const current = Math.min(index + 1, total);
  const percent = total === 0 ? 0 : Math.round((current / total) * 100);

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md bg-white/15 px-2 py-0.5 text-xs font-bold text-white">
            {level}
          </span>
          <span className="truncate text-xs text-white/70">{topic}</span>
        </div>
        <span className="shrink-0 text-sm font-bold tabular-nums text-white">
          {current}
          <span className="text-white/60"> / {total}</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-label={`Lesson progress: ${current} of ${total} words`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"
      >
        <motion.div
          className="h-full rounded-full bg-white"
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}

/**
 * The face of the flashcard: the Bangla prompt.
 */
export function FlashcardFace({
  bangla,
  category,
  articleHint,
  showArticleHint,
}: {
  bangla: string;
  category?: string;
  articleHint?: string;
  showArticleHint?: boolean;
}) {
  return (
    <motion.div
      key={bangla}
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="flex flex-col items-center gap-3"
    >
      {category ? (
        <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          {category}
        </span>
      ) : null}

      <p
        lang="bn"
        data-testid="card-bangla"
        className="text-bangla-word text-center text-5xl font-bold sm:text-6xl"
      >
        {bangla}
      </p>

      {showArticleHint && articleHint ? (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-sm font-semibold text-primary"
        >
          Hint: {articleHint}
        </motion.p>
      ) : null}
    </motion.div>
  );
}
