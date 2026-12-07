'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Lightbulb, X } from 'lucide-react';

import { AnswerFeedback } from '@/components/learning/AnswerFeedback';
import { FlashcardFace, LessonProgressBar } from '@/components/learning/LessonProgressBar';
import { MicStatus } from '@/components/learning/MicStatus';
import { MicrophoneButton } from '@/components/learning/MicrophoneButton';
import { TextAnswerInput } from '@/components/learning/TextAnswerInput';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';
import { useSpeechRecognition } from '@/lib/speech/useSpeechRecognition';
import type { AnswerReveal, CardPayload } from '@/lib/types/vocabulary';
import type { SubmitAnswerResponse, Verdict } from '@/lib/types/session';

/** How long the success state stays on screen before advancing. */
export const AUTO_ADVANCE_DELAY_MS = 900;

/** Props for the flashcard session. */
export type FlashcardSessionProps = {
  sessionId: string;
  initialCard: CardPayload;
};

/**
 * The speaking flashcard session.
 *
 * Owns the current card, submits answers to the server and renders the
 * verdict. The learner never decides whether an answer was correct — the
 * server grades it.
 */
export function FlashcardSession({
  sessionId,
  initialCard,
}: FlashcardSessionProps) {
  const router = useRouter();

  const [card, setCard] = useState<CardPayload>(initialCard);
  const [reveal, setReveal] = useState<AnswerReveal | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showArticleHint, setShowArticleHint] = useState(false);
  const [wasRevealed, setWasRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guards against a second submission for the same card.
  const answeredCardRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSpeechResult = useCallback(
    (result: { transcript: string; alternatives: string[] }) => {
      void submitAnswer(result.transcript, result.alternatives);
    },
    // `submitAnswer` is stable through useCallback below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const speech = useSpeechRecognition({ onResult: handleSpeechResult });

  /**
   * Move to the next card once the success animation has played.
   */
  const scheduleAdvance = useCallback((result: SubmitAnswerResponse) => {
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;

      if (result.completed || !result.nextCard) {
        router.push(`/summary/${sessionId}`);
        return;
      }

      setCard(result.nextCard);
      setReveal(null);
      setVerdict(null);
      setWasRevealed(false);
      setShowArticleHint(false);
      answeredCardRef.current = false;
      speech.reset();
    }, AUTO_ADVANCE_DELAY_MS);
  }, [router, sessionId, speech]);

  /**
   * Submit an answer to the server and apply the verdict.
   */
  const submitAnswer = useCallback(
    async (transcript: string, alternatives: string[] = []) => {
      if (answeredCardRef.current || isSubmitting) {
        return;
      }

      answeredCardRef.current = true;
      setIsSubmitting(true);
      setError(null);

      try {
        const response = await fetch(`/api/session/${sessionId}/answer`, {
          method: 'POST',
          headers: withAnonymousId(),
          body: JSON.stringify({
            transcript,
            cardIndex: card.index,
            alternatives,
          }),
        });

        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;

          if (response.status === 409) {
            // The card already advanced — nothing to do.
            answeredCardRef.current = false;
            setIsSubmitting(false);
            return;
          }

          throw new Error(body?.error ?? 'Could not check the answer.');
        }

        const result = (await response.json()) as SubmitAnswerResponse;

        setVerdict(result.verdict);
        setReveal(result.reveal);

        if (result.verdict === 'correct') {
          scheduleAdvance(result);
        }
      } catch (submitError) {
        answeredCardRef.current = false;
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Could not check the answer.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [card.index, isSubmitting, scheduleAdvance, sessionId],
  );

  // Clean up any pending auto-advance timer on unmount.
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  /**
   * Retry the current card after an incorrect answer.
   */
  function handleTryAgain() {
    setReveal(null);
    setVerdict(null);
    setWasRevealed(false);
    answeredCardRef.current = false;
    speech.reset();
  }

  /**
   * Continue to the next card without answering again.
   */
  function handleContinue() {
    answeredCardRef.current = false;

    if (card.index + 1 >= card.total) {
      void fetch(`/api/session/${sessionId}/complete`, {
        method: 'POST',
        headers: withAnonymousId(),
      }).finally(() => {
        router.push(`/summary/${sessionId}`);
      });
      return;
    }

    router.push(`/summary/${sessionId}`);
  }

  /**
   * Reveal the answer without answering.
   */
  function handleReveal() {
    setWasRevealed(true);
    setVerdict('incorrect');
    void fetch(`/api/session/${sessionId}/answer`, {
      method: 'POST',
      headers: withAnonymousId(),
      body: JSON.stringify({
        transcript: '',
        cardIndex: card.index,
      }),
    })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const result = (await response.json()) as SubmitAnswerResponse;
        setReveal(result.reveal);
      })
      .catch(() => {
        // The reveal is best-effort; the UI already shows the wrong state.
      });
  }

  const isListening = speech.status === 'listening';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-6">
      <header className="mb-5 flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push('/dashboard')}
          aria-label="Exit the lesson"
        >
          <X aria-hidden="true" />
        </Button>
        <div className="flex-1">
          <LessonProgressBar
            index={card.index}
            total={card.total}
            level={card.level}
            topic={card.topic}
          />
        </div>
        <ThemeToggle />
      </header>

      <section className="flex flex-1 flex-col gap-5">
        <Card className="flex flex-col items-center justify-center gap-4 p-8 sm:p-10">
          <FlashcardFace
            bangla={card.bangla}
            category={card.topic}
            articleHint={card.articleHint}
            showArticleHint={showArticleHint}
          />

          <p lang="bn" className="text-bangla-word text-base text-muted-foreground">
            জার্মান শব্দটি বলুন
          </p>

          {!reveal ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowArticleHint((current) => !current)}
              aria-pressed={showArticleHint}
            >
              <Lightbulb aria-hidden="true" />
              {showArticleHint ? 'Hide hint' : 'Show article hint'}
            </Button>
          ) : null}
        </Card>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        <AnimatePresence mode="wait">
          {!reveal ? (
            <motion.div
              key="practice"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <MicrophoneButton
                status={speech.status}
                onClick={() => {
                  if (isListening) {
                    speech.stop();
                  } else {
                    speech.start();
                  }
                }}
                interimTranscript={speech.interimTranscript}
                disabled={isSubmitting}
              />

              <MicStatus status={speech.status} />

              <TextAnswerInput
                onSubmit={(answer) => void submitAnswer(answer)}
                disabled={isSubmitting}
                isPrimary={speech.prefersTextInput}
              />

              <Button variant="ghost" size="sm" onClick={handleReveal}>
                <Eye aria-hidden="true" />
                Show the answer
              </Button>
            </motion.div>
          ) : (
            <motion.div key="feedback" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AnswerFeedback
                verdict={verdict ?? 'incorrect'}
                reveal={reveal}
                onTryAgain={handleTryAgain}
                onContinue={handleContinue}
                wasRevealed={wasRevealed}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </main>
  );
}
