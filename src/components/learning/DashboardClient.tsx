'use client';

import { motion } from 'motion/react';
import { Layers, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { LEVEL_META } from '@/data/vocabulary/topics';
import { LEVELS, type Level } from '@/lib/types/vocabulary';

/** Props for the level picker. */
export type LevelPickerProps = {
  value: Level;
  onChange: (level: Level) => void;
  /** Number of available words per level, shown on the card. */
  counts?: Partial<Record<Level, number>>;
};

/**
 * The level cards of the dashboard.
 *
 * Each level is a card with its own badge, a short description and the
 * number of words it holds. The selected card is raised and outlined.
 */
export function LevelPicker({ value, onChange, counts }: LevelPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose your level"
      className="grid gap-4 sm:grid-cols-3"
    >
      {LEVELS.map((level, index) => {
        const isActive = level === value;
        const count = counts?.[level];
        const meta = LEVEL_META[level];

        return (
          <motion.button
            key={level}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(level)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: index * 0.05 }}
            className={cn(
              'group relative flex flex-col items-start gap-3 rounded-2xl border-2 p-5 text-left transition-all',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              isActive
                ? 'border-primary bg-card shadow-lifted'
                : 'border-border bg-card/70 shadow-soft hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card hover:shadow-lifted',
            )}
          >
            {/* The accent stripe at the top of the card. */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-5 top-0 h-1 rounded-b-full transition-opacity',
                isActive ? 'bg-primary opacity-100' : 'bg-primary opacity-0',
              )}
            />

            <span
              className={cn(
                'grid size-11 place-items-center rounded-xl transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-primary/10 text-primary',
              )}
            >
              <Layers className="size-5" aria-hidden="true" />
            </span>

            <span className="flex w-full items-center justify-between gap-2">
              <span className="text-xl font-extrabold tracking-tight">
                {level}
              </span>
              {count !== undefined ? (
                <Badge
                  variant={isActive ? 'default' : 'secondary'}
                  className="tabular-nums"
                >
                  {count} words
                </Badge>
              ) : null}
            </span>

            <span className="text-sm leading-relaxed text-muted-foreground">
              {meta?.description ?? ''}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/**
 * Description line for the selected level.
 */
export function LevelDescription({ level }: { level: Level }) {
  const meta = LEVEL_META[level];
  return (
    <p className="text-sm text-muted-foreground">{meta?.description ?? ''}</p>
  );
}

/** Props for the topic picker. */
export type TopicPickerProps = {
  topics: string[];
  value: string | undefined;
  onChange: (topic: string | undefined) => void;
  /** How many words each topic holds for the current level. */
  topicCounts?: Record<string, number>;
};

/**
 * The topic chips of the dashboard.
 *
 * "All topics" clears the filter. Choosing the active topic again clears it
 * as well, so the learner always has a way back.
 */
export function TopicPicker({
  topics,
  value,
  onChange,
  topicCounts,
}: TopicPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose a topic"
      className="flex flex-wrap gap-2"
    >
      <TopicChip
        label="All topics"
        isActive={value === undefined}
        onClick={() => onChange(undefined)}
      />
      {topics.map((topic) => {
        const count = topicCounts?.[topic];
        return (
          <TopicChip
            key={topic}
            label={topic}
            isActive={value === topic}
            count={count}
            onClick={() => onChange(value === topic ? undefined : topic)}
          />
        );
      })}
    </div>
  );
}

/** One selectable topic chip. */
function TopicChip({
  label,
  isActive,
  count,
  onClick,
}: {
  label: string;
  isActive: boolean;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isActive}
      onClick={onClick}
      title={count !== undefined ? `${count} words` : undefined}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isActive
          ? 'border-primary bg-primary text-primary-foreground shadow-soft'
          : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-foreground',
      )}
    >
      {label}
      {count !== undefined ? (
        <span
          className={cn(
            'text-xs font-bold tabular-nums',
            isActive ? 'text-primary-foreground/70' : 'text-muted-foreground/70',
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

/**
 * Primary action button for starting a lesson.
 */
export function StartLessonButton({
  disabled,
  onClick,
  isStarting,
}: {
  disabled?: boolean;
  onClick: () => void;
  isStarting?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground shadow-lifted transition-all hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50"
    >
      <Sparkles className="size-5" aria-hidden="true" />
      {isStarting ? 'Starting…' : 'Start speaking lesson'}
    </button>
  );
}
