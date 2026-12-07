'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Flame, RotateCcw, Target, TrendingUp } from 'lucide-react';

import {
  LevelDescription,
  LevelPicker,
  SelectionSummary,
  StartLessonButton,
  TopicPicker,
} from '@/components/learning/DashboardClient';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';
import { DEFAULT_LESSON_SIZE } from '@/lib/session/engine';
import type { DashboardStats } from '@/lib/types/progress';
import type { Level } from '@/lib/types/vocabulary';

/**
 * The learning dashboard.
 *
 * Level and topic selection live here, together with the learner's progress
 * statistics and the entry point into a speaking session.
 */
export function DashboardClient({
  topics,
  initialCounts,
}: {
  topics: string[];
  initialCounts: Partial<Record<Level, number>>;
}) {
  const router = useRouter();

  const [level, setLevel] = useState<Level>('A1');
  const [topic, setTopic] = useState<string | undefined>(undefined);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load the learner statistics after the first paint.
  useEffect(() => {
    let cancelled = false;

    async function loadStats() {
      try {
        const response = await fetch('/api/progress', {
          headers: withAnonymousId(),
        });
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as DashboardStats;
        if (!cancelled) {
          setStats(data);
        }
      } catch {
        // Statistics are optional — the lesson still works without them.
      }
    }

    void loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

  const availableWords = topic
    ? (stats?.wordsPracticed ?? 0) && initialCounts[level]
      ? initialCounts[level]
      : (initialCounts[level] ?? 0)
    : (initialCounts[level] ?? 0);

  async function startLesson() {
    setIsStarting(true);
    setError(null);

    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: withAnonymousId(),
        body: JSON.stringify({
          level,
          topic,
          count: DEFAULT_LESSON_SIZE,
          mode: 'speak',
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? 'Could not start the lesson.');
      }

      const data = (await response.json()) as { sessionId: string };
      router.push(`/learn/${data.sessionId}`);
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : 'Could not start the lesson.',
      );
      setIsStarting(false);
    }
  }

  async function startReview() {
    setIsStarting(true);
    setError(null);

    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: withAnonymousId(),
        body: JSON.stringify({
          level,
          topic,
          count: DEFAULT_LESSON_SIZE,
          mode: 'review',
        }),
      });

      if (!response.ok) {
        throw new Error('Could not start the review session.');
      }

      const data = (await response.json()) as { sessionId: string };
      router.push(`/learn/${data.sessionId}`);
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : 'Could not start the review session.',
      );
      setIsStarting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-accent">WortSpiel</p>
          <h1 className="text-2xl font-extrabold tracking-tight">
            কী শিখবেন আজ?
          </h1>
        </div>
        <ThemeToggle />
      </header>

      <StatsStrip stats={stats} />

      <section className="mt-8 space-y-4">
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Level
          </h2>
          <LevelPicker value={level} onChange={setLevel} counts={initialCounts} />
          <div className="mt-2">
            <LevelDescription level={level} />
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Topic
          </h2>
          <TopicPicker topics={topics} value={topic} onChange={setTopic} />
        </div>

        <SelectionSummary
          level={level}
          topic={topic}
          wordCount={availableWords}
          lessonSize={DEFAULT_LESSON_SIZE}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        <div className="space-y-2">
          <StartLessonButton
            onClick={() => void startLesson()}
            isStarting={isStarting}
          />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => void startReview()}
            disabled={isStarting || (stats?.wordsToReview ?? 0) === 0}
          >
            <RotateCcw aria-hidden="true" />
            Review mistakes
            {stats && stats.wordsToReview > 0 ? (
              <Badge variant="secondary">{stats.wordsToReview}</Badge>
            ) : null}
          </Button>
          {(stats?.wordsToReview ?? 0) === 0 ? (
            <p className="text-center text-xs text-muted-foreground">
              Words you answer incorrectly will appear here for review.
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}

/**
 * The statistics row at the top of the dashboard.
 */
export function StatsStrip({ stats }: { stats: DashboardStats | null }) {
  const items = [
    {
      icon: <Target className="size-4" aria-hidden="true" />,
      label: 'Practiced',
      value: stats?.wordsPracticed ?? 0,
    },
    {
      icon: <TrendingUp className="size-4" aria-hidden="true" />,
      label: 'Accuracy',
      value: stats ? `${Math.round(stats.accuracy * 100)}%` : '—',
    },
    {
      icon: <Flame className="size-4" aria-hidden="true" />,
      label: 'Streak',
      value: stats?.sessionStreak ?? 0,
    },
    {
      icon: <RotateCcw className="size-4" aria-hidden="true" />,
      label: 'To review',
      value: stats?.wordsToReview ?? 0,
    },
  ];

  return (
    <section aria-label="Your progress">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Card className="p-4">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {item.icon}
                {item.label}
              </span>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">
                {item.value}
              </p>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
