'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';
import type { SessionSummaryData } from '@/lib/types/session';

/**
 * The mistake review entry point.
 *
 * Reads the mistakes of the finished session and starts a new review session
 * with exactly those words.
 */
export function ReviewStarter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');

  const [summary, setSummary] = useState<SessionSummaryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    if (!sessionId) {
      setError('No session to review.');
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/session/${sessionId}/summary`, {
          headers: withAnonymousId(),
        });
        if (!response.ok) {
          throw new Error('Could not load the mistakes.');
        }
        const data = (await response.json()) as SessionSummaryData;
        if (!cancelled) {
          setSummary(data);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load the mistakes.',
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function startReview() {
    if (!sessionId) {
      return;
    }

    setIsStarting(true);
    setError(null);

    try {
      // Fetch the mistake ids, then start a review session with them.
      const response = await fetch(`/api/session/${sessionId}/mistakes`, {
        headers: withAnonymousId(),
      });
      if (!response.ok) {
        throw new Error('Could not start the review.');
      }

      const { vocabularyIds } = (await response.json()) as {
        vocabularyIds: string[];
      };

      if (vocabularyIds.length === 0) {
        throw new Error('There are no mistakes left to review.');
      }

      const createResponse = await fetch('/api/session', {
        method: 'POST',
        headers: withAnonymousId(),
        body: JSON.stringify({
          level: summary?.level ?? 'A1',
          topic: summary?.topic,
          mode: 'review',
          vocabularyIds,
        }),
      });

      if (!createResponse.ok) {
        throw new Error('Could not start the review.');
      }

      const data = (await createResponse.json()) as { sessionId: string };
      router.push(`/learn/${data.sessionId}`);
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : 'Could not start the review.',
      );
      setIsStarting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight">
        Review mistakes
      </h1>

      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      {!summary ? (
        <p className="text-sm text-muted-foreground">Loading your mistakes…</p>
      ) : summary.mistakes.length === 0 ? (
        <Card className="p-6">
          <p className="font-bold">Nothing to review</p>
          <p className="mt-1 text-sm text-muted-foreground">
            You answered every word correctly. Start a new lesson to keep
            practising.
          </p>
          <Button
            className="mt-4"
            onClick={() => router.push('/dashboard')}
          >
            Back to the dashboard
          </Button>
        </Card>
      ) : (
        <Card className="space-y-4 p-6">
          <p className="text-sm text-muted-foreground">
            Practise these {summary.mistakes.length} word
            {summary.mistakes.length === 1 ? '' : 's'} again. A word leaves the
            list as soon as you say it correctly.
          </p>

          <ul className="space-y-2">
            {summary.mistakes.map((mistake) => (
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

          <Button
            className="w-full"
            onClick={() => void startReview()}
            disabled={isStarting}
          >
            {isStarting ? 'Starting…' : 'Start reviewing'}
          </Button>
        </Card>
      )}
    </main>
  );
}
