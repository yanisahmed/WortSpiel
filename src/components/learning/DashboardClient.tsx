'use client';

import { useMemo } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LEVELS, type Level } from '@/lib/types/vocabulary';
import { LEVEL_META } from '@/data/vocabulary/topics';

/** Props for the level picker. */
export type LevelPickerProps = {
  value: Level;
  onChange: (level: Level) => void;
  /** Number of available words per level, used for the badge. */
  counts?: Partial<Record<Level, number>>;
};

/**
 * Segmented control for choosing the learner's level.
 */
export function LevelPicker({ value, onChange, counts }: LevelPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose your level"
      className="grid grid-cols-3 gap-2"
    >
      {LEVELS.map((level) => {
        const isActive = level === value;
        const count = counts?.[level];

        return (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(level)}
            className={[
              'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2 transition-all',
              isActive
                ? 'border-primary bg-primary/10 text-foreground shadow-sm'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/50',
            ].join(' ')}
          >
            <span className="text-base font-extrabold">{level}</span>
            {count !== undefined ? (
              <span className="text-xs font-medium">{count} words</span>
            ) : null}
          </button>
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

/**
 * Chip grid for choosing a topic. "All topics" clears the filter.
 */
export type TopicPickerProps = {
  topics: string[];
  value: string | undefined;
  onChange: (topic: string | undefined) => void;
  /** Topics that have too few words for a full lesson. */
  limitedTopics?: string[];
};

export function TopicPicker({
  topics,
  value,
  onChange,
  limitedTopics = [],
}: TopicPickerProps) {
  const limited = useMemo(() => new Set(limitedTopics), [limitedTopics]);

  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose a topic">
      <TopicChip
        label="All topics"
        isActive={value === undefined}
        onClick={() => onChange(undefined)}
      />
      {topics.map((topic) => (
        <TopicChip
          key={topic}
          label={topic}
          isActive={value === topic}
          isLimited={limited.has(topic)}
          onClick={() => onChange(value === topic ? undefined : topic)}
        />
      ))}
    </div>
  );
}

/** One selectable topic chip. */
function TopicChip({
  label,
  isActive,
  isLimited = false,
  onClick,
}: {
  label: string;
  isActive: boolean;
  isLimited?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isActive}
      onClick={onClick}
      className={[
        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
        isActive
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/60',
      ].join(' ')}
    >
      {label}
      {isLimited ? (
        <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
          few
        </Badge>
      ) : null}
    </button>
  );
}

/**
 * The card that confirms the current selection before starting a lesson.
 */
export function SelectionSummary({
  level,
  topic,
  wordCount,
  lessonSize,
}: {
  level: Level;
  topic?: string;
  wordCount: number;
  lessonSize: number;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">Your lesson</p>
          <p className="text-xs text-muted-foreground">
            {level} · {topic ?? 'All topics'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold tabular-nums">
            {Math.min(wordCount, lessonSize)}
          </p>
          <p className="text-xs text-muted-foreground">of {lessonSize} words</p>
        </div>
      </div>
      {wordCount < lessonSize ? (
        <p className="mt-2 text-xs text-warning">
          Only {wordCount} words are available for this selection — the lesson
          will be shorter.
        </p>
      ) : null}
    </Card>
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
    <Button size="lg" className="w-full" disabled={disabled} onClick={onClick}>
      {isStarting ? 'Starting…' : 'Start speaking lesson'}
    </Button>
  );
}
