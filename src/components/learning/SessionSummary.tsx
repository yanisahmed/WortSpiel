'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, RotateCcw, Target } from 'lucide-react';

import { AppShell } from '@/components/layout/AppShell';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';
import type { SessionSummaryData } from '@/lib/types/session';

/**
 * The session summary.
 *
 * Shows how the session went and offers the two natural next steps:
 * repeat the mistakes, or start the next lesson.
 */
export function SessionSummary({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<SessionSummaryData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/session/${sessionId}/summary`, {
          headers: withAnonymousId(),
        });
        if (!response.ok) {
          throw new Error('Could not load the summary.');
        }
        const payload = (await response.json()) as SessionSummaryData;
        if (!cancelled) {
          setData(payload);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load the summary.',
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (error) {
    return (
      <AppShell>
        <main className="grid min-h-[60vh] place-items-center px-5">
          <p role="alert" className="text-center text-sm text-destructive">
            {error}
          </p>
        </main>
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <main className="grid min-h-[60vh] place-items-center px-5">
          <p className="text-center text-sm text-muted-foreground">
            Loading your results…
          </p>
        </main>
      </AppShell>
    );
  }

  const accuracyPercent = Math.round(data.accuracy * 100);
  const hasMistakes = data.mistakes.length > 0;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-accent">Lesson complete</p>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {data.mode === 'review' ? 'Review finished' : 'Session summary'}
            </h1>
          </div>
          <ThemeToggle />
        </header>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5"
        >
          <Card className="flex flex-col items-center gap-4 p-8 shadow-lifted">
            <AccuracyRing percentage={accuracyPercent} />
            <div className="text-center">
              <p className="text-lg font-bold">
                {data.correctCount} of {data.totalWords} correct
              </p>
              <p className="text-sm text-muted-foreground">
                {data.level ? `${data.level} · ` : ''}
                {data.topic ?? 'All topics'}
              </p>
            </div>
          </Card>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Practiced" value={data.totalWords} />
          <StatTile label="Correct" value={data.correctCount} tone="success" />
          <StatTile label="Incorrect" value={data.incorrectCount} tone="warning" />
          <StatTile label="New words" value={data.newWords} />
        </div>

        {data.mode === 'review' && data.mistakesFixed > 0 ? (
          <Card className="border-success/40 bg-success/10 p-4">
            <p className="text-sm font-bold text-success">
              {data.mistakesFixed} of {data.mistakes.length + data.mistakesFixed}{' '}
              mistakes fixed
            </p>
          </Card>
        ) : null}

        {hasMistakes ? (
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              <Target className="size-4" aria-hidden="true" />
              Words to review
            </h2>
            <ul className="space-y-2">
              {data.mistakes.map((mistake) => (
                <li
                  key={mistake.german}
                  className="flex items-center justify-between gap-3 rounded-xl bg-secondary/50 px-3 py-2"
                >
                  <span lang="bn" className="text-bangla-word text-base font-semibold">
                    {mistake.bangla}
                  </span>
                  <span className="text-german-word text-sm font-medium text-muted-foreground">
                    {mistake.article ? `${mistake.article} ${mistake.german}` : mistake.german}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div className="space-y-2">
          <Button asChild size="lg" className="w-full">
            <Link href="/dashboard">
              Next lesson
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          {hasMistakes ? (
            <Button asChild variant="outline" className="w-full">
              <Link href={`/review?session=${sessionId}`}>
                <RotateCcw aria-hidden="true" />
                Review mistakes
              </Link>
            </Button>
          ) : null}
        </div>
        </motion.div>
      </main>
    </AppShell>
  );
}

/** The accuracy ring at the centre of the summary. */
function AccuracyRing({ percentage }: { percentage: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percentage / 100);

  return (
    <div
      role="img"
      aria-label={`Accuracy ${percentage} percent`}
      className="relative grid size-32 place-items-center"
    >
      <svg viewBox="0 0 128 128" className="size-32 -rotate-90">
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          strokeWidth="10"
          className="stroke-secondary"
        />
        <motion.circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-primary"
          initial={{ strokeDasharray: `0 ${circumference}` }}
          animate={{ strokeDasharray: `${circumference - offset} ${circumference}` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      <span className="absolute text-3xl font-extrabold tabular-nums">
        {percentage}%
      </span>
    </div>
  );
}

/** One statistic tile. */
function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'success' | 'warning';
}) {
  return (
    <Card className="p-4 shadow-soft">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={[
          'mt-1 text-2xl font-extrabold tabular-nums',
          tone === 'success' ? 'text-success' : '',
          tone === 'warning' ? 'text-warning' : '',
        ].join(' ')}
      >
        {value}
      </p>
    </Card>
  );
}
