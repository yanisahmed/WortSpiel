'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  BookOpen,
  Flame,
  Mic,
  RotateCcw,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

import { AppShell } from '@/components/layout/AppShell';
import {
  LevelPicker,
  StartLessonButton,
  TopicPicker,
} from '@/components/learning/DashboardClient';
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
  initialTopicCounts,
  initialLevel = 'A1',
}: {
  topics: string[];
  initialCounts: Partial<Record<Level, number>>;
  /** How many words each topic holds for the current level. */
  initialTopicCounts?: Record<string, number>;
  initialLevel?: Level;
}) {
  const router = useRouter();

  const [level, setLevel] = useState<Level>(initialLevel);
  const [topic, setTopic] = useState<string | undefined>(undefined);
  const [topicCounts, setTopicCounts] = useState<Record<string, number>>(
    initialTopicCounts ?? {},
  );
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

  // Load the topic counts when the learner switches level.
  useEffect(() => {
    let cancelled = false;

    async function loadTopicCounts() {
      try {
        const response = await fetch(
          `/api/vocabulary/counts?level=${level}`,
        );
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as { topicCounts: Record<string, number> };
        if (!cancelled) {
          setTopicCounts(data.topicCounts);
        }
      } catch {
        // The counts are a nice-to-have; the lesson still works without them.
      }
    }

    void loadTopicCounts();
    return () => {
      cancelled = true;
    };
  }, [level]);

  const availableWords = initialCounts[level] ?? 0;

  /**
   * How many words the current selection holds.
   *
   * With a topic selected the count comes from the topic counts, otherwise it
   * is the whole level.
   */
  const selectedWordCount = useMemo(() => {
    if (topic) {
      return topicCounts?.[topic] ?? 0;
    }
    return availableWords;
  }, [availableWords, topic, topicCounts]);

  const lessonWordCount = Math.min(selectedWordCount, DEFAULT_LESSON_SIZE);

  async function startLesson(mode: 'speak' | 'review') {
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
          mode,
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

  const wordsToReview = stats?.wordsToReview ?? 0;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* The hero panel of the design. */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-brand-gradient relative overflow-hidden rounded-3xl px-6 py-8 shadow-lifted sm:px-10 sm:py-10"
        >
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-20 right-24 size-48 rounded-full bg-white/[0.07] blur-2xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <Badge className="mb-4 border-white/25 bg-white/15 text-white hover:bg-white/15">
                <Mic className="size-3.5" aria-hidden="true" />
                Speak German out loud
              </Badge>
              <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                কী শিখবেন আজ?
              </h1>
              <p className="mt-3 max-w-lg text-pretty text-sm leading-relaxed text-white/80 sm:text-base">
                Pick a level, choose a topic and say the German word. Every word
                you get wrong comes back until you say it right.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col lg:items-end">
              <StartLessonButton
                onClick={() => void startLesson('speak')}
                isStarting={isStarting}
              />
              <Button
                variant="ghost"
                onClick={() => void startLesson('review')}
                disabled={isStarting || wordsToReview === 0}
                className="h-11 w-full justify-center border border-white/25 text-white hover:bg-white/15 hover:text-white sm:w-auto"
              >
                <RotateCcw aria-hidden="true" />
                Review mistakes
                {wordsToReview > 0 ? (
                  <Badge className="border-white/25 bg-white/20 text-white hover:bg-white/20">
                    {wordsToReview}
                  </Badge>
                ) : null}
              </Button>
            </div>
          </div>
        </motion.section>

        <StatsStrip stats={stats} />

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-8">
            <section>
              <SectionHeading
                title="Level"
                hint="Start where you are comfortable."
              />
              <LevelPicker
                value={level}
                onChange={setLevel}
                counts={initialCounts}
              />
            </section>

            <section>
              <SectionHeading
                title="Topic"
                hint="Narrow it down, or practise everything."
              />
              <TopicPicker
                topics={topics}
                value={topic}
                onChange={setTopic}
                topicCounts={topicCounts ?? undefined}
              />
            </section>
          </div>

          {/* The sticky summary of the selection. */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card className="space-y-5 p-5 shadow-soft">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                  Your lesson
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {level} · {topic ?? 'All topics'}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3">
                <SummaryMetric label="Words" value={lessonWordCount} />
                <SummaryMetric
                  label="Topics"
                  value={topic ? 1 : topics.length}
                />
              </dl>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-secondary/40 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                    <BookOpen className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs text-muted-foreground">
                      Words in this lesson
                    </p>
                    <p className="text-sm font-bold">
                      {lessonWordCount} of {DEFAULT_LESSON_SIZE}
                    </p>
                  </div>
                </div>
                <span className="text-2xl font-extrabold tabular-nums">
                  {lessonWordCount}
                </span>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </p>
              ) : null}

              {wordsToReview === 0 ? (
                <p className="text-center text-xs text-muted-foreground">
                  Words you answer incorrectly will appear here for review.
                </p>
              ) : null}
            </Card>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}

/**
 * A small heading above a section of the dashboard.
 */
function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      {hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * One metric of the selection summary.
 */
function SummaryMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * The statistics row at the top of the dashboard.
 */
export function StatsStrip({ stats }: { stats: DashboardStats | null }) {
  const items: { icon: LucideIcon; label: string; value: string | number }[] = [
    {
      icon: Target,
      label: 'Practiced',
      value: stats?.wordsPracticed ?? 0,
    },
    {
      icon: TrendingUp,
      label: 'Accuracy',
      value: stats ? `${Math.round(stats.accuracy * 100)}%` : '—',
    },
    {
      icon: Flame,
      label: 'Streak',
      value: stats?.sessionStreak ?? 0,
    },
    {
      icon: RotateCcw,
      label: 'To review',
      value: stats?.wordsToReview ?? 0,
    },
  ];

  return (
    <section aria-label="Your progress" className="mt-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((item, index) => {
          const Icon = item.icon;

          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.05 }}
            >
              <Card className="flex items-center gap-3 p-4 shadow-soft">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="text-xl font-extrabold tabular-nums">
                    {item.value}
                  </p>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
