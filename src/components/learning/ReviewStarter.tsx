'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';

import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';

/** One word that is still waiting to be reviewed. */
type ReviewWord = {
  bangla: string;
  german: string;
  article?: string;
};

/**
 * The mistake review mode.
 *
 * It lists the words the learner has not yet answered correctly and starts a
 * review session with exactly those words.
 */
export function ReviewStarter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');

  const [words, setWords] = useState<ReviewWord[] | null>(null);
  const [vocabularyIds, setVocabularyIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const query = sessionId ? `?session=${sessionId}` : '';
        const response = await fetch(`/api/review${query}`, {
          headers: withAnonymousId(),
        });
        if (!response.ok) {
          throw new Error('Could not load the words to review.');
        }
        const data = (await response.json()) as {
          mistakes: ReviewWord[];
          vocabularyIds: string[];
        };
        if (!cancelled) {
          setWords(data.mistakes);
          setVocabularyIds(data.vocabularyIds);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load the words to review.',
          );
          setWords([]);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function startReview() {
    if (vocabularyIds.length === 0) {
      return;
    }

    setIsStarting(true);
    setError(null);

    try {
      const createResponse = await fetch('/api/session', {
        method: 'POST',
        headers: withAnonymousId(),
        body: JSON.stringify({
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

  const hasWords = (words?.length ?? 0) > 0;

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Badge className="mb-3">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Review mistakes
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Words that came back
          </h1>
          <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">
            Every word you answered incorrectly is waiting here. Say it correctly
            and it leaves the list for good.
          </p>
        </motion.div>

        {error ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {words === null ? (
          <p className="mt-6 text-sm text-muted-foreground">
            Loading your words…
          </p>
        ) : !hasWords ? (
          <Card className="mt-6 p-8 text-center shadow-soft">
            <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </span>
            <p className="text-lg font-extrabold">Nothing to review</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              You answered every word correctly. Start a new lesson to keep
              practising.
            </p>
            <Button
              className="mt-5"
              onClick={() => router.push('/dashboard')}
            >
              Back to the dashboard
            </Button>
          </Card>
        ) : (
          <Card className="mt-6 p-6 shadow-soft">
            <p className="text-sm text-muted-foreground">
              Practise these {words.length} word
              {words.length === 1 ? '' : 's'} again. A word leaves the list as
              soon as you say it correctly.
            </p>

            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {words.map((word) => (
                <li
                  key={word.german}
                  className="flex items-center justify-between gap-3 rounded-xl bg-secondary/50 px-3.5 py-2.5"
                >
                  <span
                    lang="bn"
                    className="text-bangla-word text-base font-semibold"
                  >
                    {word.bangla}
                  </span>
                  <span className="text-german-word text-sm font-medium text-muted-foreground">
                    {word.article ? `${word.article} ${word.german}` : word.german}
                  </span>
                </li>
              ))}
            </ul>

            <Button
              size="lg"
              className="mt-6 w-full"
              onClick={() => void startReview()}
              disabled={isStarting}
            >
              <Sparkles aria-hidden="true" />
              {isStarting ? 'Starting…' : 'Start reviewing'}
            </Button>
          </Card>
        )}
      </main>
    </AppShell>
  );
}
