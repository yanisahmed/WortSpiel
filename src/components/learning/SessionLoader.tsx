'use client';

import { useEffect, useState } from 'react';

import { FlashcardSession } from '@/components/learning/FlashcardSession';
import { withAnonymousId } from '@/lib/client/sessionId';
import type { CardPayload } from '@/lib/types/vocabulary';

/**
 * Loads the session card in the browser.
 *
 * The anonymous identity lives in localStorage, so the first request cannot
 * carry the header. The card payload itself contains no answer — the server
 * holds the expected answer until the learner responds.
 */
export function SessionLoader({ sessionId }: { sessionId: string }) {
  const [card, setCard] = useState<CardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/session/${sessionId}/card`, {
          headers: withAnonymousId(),
        });

        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? 'This lesson no longer exists.'
              : 'Could not load the lesson.',
          );
        }

        const data = (await response.json()) as { card: CardPayload };
        if (!cancelled) {
          setCard(data.card);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load the lesson.',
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
      <main className="grid min-h-dvh place-items-center px-5">
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      </main>
    );
  }

  if (!card) {
    return (
      <main className="grid min-h-dvh place-items-center px-5">
        <p className="text-center text-sm text-muted-foreground">
          Loading your lesson…
        </p>
      </main>
    );
  }

  return <FlashcardSession sessionId={sessionId} initialCard={card} />;
}
