'use client';

import { motion } from 'motion/react';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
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
 */
export function LessonProgressBar({
  index,
  total,
  level,
  topic,
}: LessonProgressBarProps) {
  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Badge>{level}</Badge>
          <span className="truncate text-xs text-muted-foreground">{topic}</span>
        </div>
        <span className="shrink-0 text-sm font-bold tabular-nums">
          {Math.min(index + 1, total)} of {total}
        </span>
      </div>
      <Progress
        value={Math.min(index + 1, total)}
        max={total}
        label={`Lesson progress: ${Math.min(index + 1, total)} of ${total} words`}
      />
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
