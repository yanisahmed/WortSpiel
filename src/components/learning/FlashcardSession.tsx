'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Lightbulb, X } from 'lucide-react';

import { AnswerFeedback } from '@/components/learning/AnswerFeedback';
import { FlashcardFace, LessonProgressBar } from '@/components/learning/LessonProgressBar';
import { MicStatus } from '@/components/learning/MicStatus';
import { MicrophoneButton } from '@/components/learning/MicrophoneButton';
import { SectionComplete } from '@/components/learning/SectionComplete';
import { TextAnswerInput } from '@/components/learning/TextAnswerInput';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withAnonymousId } from '@/lib/client/sessionId';
import {
  closeAudioContext,
  playSuccessSound,
  unlockAudioOnFirstGesture,
} from '@/lib/speech/answerSounds';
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
  const [isSectionComplete, setIsSectionComplete] = useState(false);

  // Guards against a second submission for the same card.
  const answeredCardRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * The microphone hook keeps its `onResult` callback in a ref, so the
   * callback identity does not matter to it. The ref below breaks the
   * circular dependency between the hook and `submitAnswer`: the hook is
   * created first, and `submitAnswer` is registered with it afterwards.
   */
  const submitAnswerRef = useRef<
    (transcript: string, alternatives?: string[]) => Promise<void>
  >(async () => {});

  const speech = useSpeechRecognition({
    onResult: (result) => {
      void submitAnswerRef.current(result.transcript, result.alternatives);
    },
  });

  // The hook returns a fresh object on every render, so the callbacks below
 // read `reset` through a ref instead of depending on the whole object.
  const resetSpeechRef = useRef<() => void>(() => {});
  resetSpeechRef.current = speech.reset;

  const resumeSpeechRef = useRef<() => void>(() => {});
  resumeSpeechRef.current = speech.resume;

  const toggleSpeechRef = useRef<() => void>(() => {});
  toggleSpeechRef.current = speech.toggle;

  const holdSpeechRef = useRef<() => void>(() => {});
  holdSpeechRef.current = speech.hold;

  /**
   * Reopen the microphone after an answer was graded.
   *
   * This is a no-op when the learner paused the microphone, so pausing is
   * always respected.
   */
  const resumeSpeech = useCallback(() => {
    resumeSpeechRef.current();
  }, []);

  /**
   * Re-sync the client with the card the server considers current.
   *
   * The server is authoritative about which card is next. When the two
   * disagree — for example after a duplicated submission — the client
   * fetches the real card instead of guessing.
   */
  const resyncCard = useCallback(async () => {
    try {
      const response = await fetch(`/api/session/${sessionId}/card`, {
        headers: withAnonymousId(),
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as { card: CardPayload };
      setCard(data.card);
      setReveal(null);
      setVerdict(null);
      setWasRevealed(false);
      answeredCardRef.current = false;
    } catch {
      // Keep the current card; the learner can retry the answer.
    }
  }, [sessionId]);

  /**
   * Move to the next card once the success animation has played.
   */
  const scheduleAdvance = useCallback((result: SubmitAnswerResponse) => {
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;

      if (result.completed || !result.nextCard) {
        // The section is finished — say so instead of jumping to the summary.
        setIsSectionComplete(true);
        resetSpeechRef.current();
        return;
      }

      setCard(result.nextCard);
      setReveal(null);
      setVerdict(null);
      setWasRevealed(false);
      setShowArticleHint(false);
      answeredCardRef.current = false;
      resetSpeechRef.current();
      resumeSpeech();
    }, AUTO_ADVANCE_DELAY_MS);
  }, [resumeSpeech]);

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
            // The card already advanced on the server. The local index is
            // stale, so re-sync with the server and let the learner retry.
            answeredCardRef.current = false;
            setIsSubmitting(false);
            resetSpeechRef.current();
            void resyncCard();
            return;
          }
          throw new Error(body?.error ?? 'Could not check the answer.');
        }

        const result = (await response.json()) as SubmitAnswerResponse;

        setVerdict(result.verdict);
        setReveal(result.reveal);

        if (result.verdict === 'correct') {
          // A short chime confirms the answer without looking at the screen.
          void playSuccessSound();
          scheduleAdvance(result);
        } else {
          // The microphone entered `processing` when the final transcript
          // arrived. Leave that state for every other verdict, otherwise the
          // button stays stuck on "Checking your answer…".
          resetSpeechRef.current();
        }
      } catch (submitError) {
        answeredCardRef.current = false;
        resetSpeechRef.current();
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Could not check the answer.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [card.index, isSubmitting, resyncCard, scheduleAdvance, sessionId],
  );

  // Register the current implementation for the microphone callback.
  submitAnswerRef.current = submitAnswer;

  // Clean up any pending auto-advance timer on unmount.
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  /**
   * Open the microphone as soon as the section starts.
   *
   * The learner asked for continuous speech practice, so the microphone is
   * held open until they pause it. The browser only asks for permission on
   * the first `start()`, which happens here.
   */
  useEffect(() => {
    holdSpeechRef.current();

    // Browsers block audio until the page sees a gesture, and the
    // microphone opens on its own — so unlock the audio early.
    const unlockAudio = unlockAudioOnFirstGesture();

    return () => {
      unlockAudio();
      resetSpeechRef.current();
      closeAudioContext();
    };  }, []);

  /**
   * Retry the current card after an incorrect answer.
   */
  function handleTryAgain() {
    setReveal(null);
    setVerdict(null);
    setWasRevealed(false);
    answeredCardRef.current = false;
    resetSpeechRef.current();
    resumeSpeech();
  }

  /**
   * Continue to the next card without answering again.
   */
  function handleContinue() {
    answeredCardRef.current = false;
    resetSpeechRef.current();

    if (card.index + 1 >= card.total) {
      setIsSectionComplete(true);
      return;
    }

    // The learner moves on to the next card instead of leaving the section.
    void fetch(`/api/session/${sessionId}/card`, {
      headers: withAnonymousId(),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('Could not load the next card.');
        }

        const data = (await response.json()) as { card: CardPayload };
        setCard(data.card);
        setReveal(null);
        setVerdict(null);
        setWasRevealed(false);
        setShowArticleHint(false);
        resumeSpeech();
      })
      .catch(() => {
        // Keep the current card; the learner can retry the answer.
      });
  }

  /**
   * Pause or resume the microphone.
   *
   * The learner stays in control of when the microphone is open.
   */
  function handleToggleMicrophone() {
    toggleSpeechRef.current();
  }

  /**
   * Leave the finished section and go to the summary.
   */
  function handleFinish() {
    answeredCardRef.current = false;
    resetSpeechRef.current();
    void fetch(`/api/session/${sessionId}/complete`, {
      method: 'POST',
      headers: withAnonymousId(),
    }).finally(() => {
      router.push(`/summary/${sessionId}`);
    });
  }

  /**
   * Reveal the answer without answering.
   */
  function handleReveal() {
    setWasRevealed(true);
    setVerdict('incorrect');
    resetSpeechRef.current();
    resumeSpeech();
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
          {isSectionComplete ? (
            <motion.div
              key="complete"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <SectionComplete
                total={card.total}
                onFinish={handleFinish}
              />
            </motion.div>
          ) : !reveal ? (
            <motion.div
              key="practice"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <MicrophoneButton
                status={speech.status}
                onClick={handleToggleMicrophone}
                interimTranscript={speech.interimTranscript}
                disabled={isSubmitting}
                isHolding={speech.isContinuous}
              />

              <MicStatus
                status={speech.status}
                isHolding={speech.isContinuous}
              />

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
