'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Lightbulb, X } from 'lucide-react';

import { CardResult, CorrectFlash } from '@/components/learning/CardResult';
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

/**
 * How long the correct answer stays on screen before the next word.
 *
 * The answer itself is never shown — only a brief confirmation. The window is
 * long enough for the confirmation to be read out by a screen reader and to
 * be noticed by a learner who is not watching the screen closely.
 */
export const CORRECT_FEEDBACK_MS = 1400;

/**
 * How long the correct word stays on screen after a wrong answer.
 *
 * Long enough to read it and say it back, short enough to keep the pace.
 */
export const WRONG_FEEDBACK_MS = 2600;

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
  const [isCorrect, setIsCorrect] = useState(false);
  /** How many words still have to be said correctly. */
  const [remainingWrongCount, setRemainingWrongCount] = useState(0);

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
   * Move to the next card once the result has been shown.
   *
   * A correct answer is confirmed briefly and the answer itself is never
   * displayed. A wrong answer stays on screen long enough to read the
   * correct word before the lesson moves on.
   */
  const scheduleAdvance = useCallback(
    (result: SubmitAnswerResponse, delayMs: number) => {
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
        setIsCorrect(false);
        answeredCardRef.current = false;
        resetSpeechRef.current();
        resumeSpeech();
      }, delayMs);
    },
    [resumeSpeech],
  );

  /**
   * Submit an answer to the server and apply the verdict.
   */
  const submitAnswer = useCallback(
    async (transcript: string, alternatives: string[] = []) => {
      if (answeredCardRef.current || isSubmitting) {
        return;
      }

      // Nothing was heard, so there is nothing to grade. The card stays where
      // it is and the learner can try again.
      if (!transcript.trim()) {
        answeredCardRef.current = false;
        resetSpeechRef.current();
        resumeSpeech();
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
        setRemainingWrongCount(result.remainingWrongCount ?? 0);

        if (result.verdict === 'correct') {
          // A short chime confirms the answer without looking at the screen.
          void playSuccessSound();
          // The correct answer is never shown — only a brief confirmation.
          setReveal(null);
          setIsCorrect(true);
          scheduleAdvance(result, CORRECT_FEEDBACK_MS);
        } else if (result.verdict === 'no_speech') {
          // Nothing was heard, so nothing was answered. The card stays where
          // it is and the learner can try again — the word is not a mistake
          // and it does not come back later.
          answeredCardRef.current = false;
          setIsCorrect(false);
          setReveal(null);
          setError(null);
          resetSpeechRef.current();
          resumeSpeech();
        } else {
          // A wrong answer shows the correct word in place of the card.
          // The microphone entered `processing` when the final transcript
          // arrived. Leave that state for every other verdict, otherwise the
          // button stays stuck on "Checking your answer…".
          setIsCorrect(false);
          setReveal(result.reveal);
          resetSpeechRef.current();
          scheduleAdvance(result, WRONG_FEEDBACK_MS);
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
    [
      card.index,
      isSubmitting,
      resyncCard,
      resumeSpeech,
      scheduleAdvance,
      sessionId,
    ],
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
    };
  }, []);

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
   *
   * The word is shown in place of the card and the lesson moves on, exactly
   * as it does for a wrong answer.
   */
  function handleReveal() {
    setWasRevealed(true);
    setVerdict('incorrect');
    resetSpeechRef.current();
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
        scheduleAdvance(result, WRONG_FEEDBACK_MS);
      })
      .catch(() => {
        // The reveal is best-effort; the UI already shows the wrong state.
      });
  }

  return (
    <main className="flex min-h-dvh w-full flex-col bg-background">
      {/* The brand bar of the lesson. */}
      <header className="bg-brand sticky top-0 z-40 shadow-soft">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/dashboard')}
            aria-label="Exit the lesson"
            className="text-white hover:bg-white/10 hover:text-white"
          >
            <X aria-hidden="true" />
          </Button>
          <div className="min-w-0 flex-1">
            <LessonProgressBar
              index={card.index}
              total={card.total}
              level={card.level}
              topic={card.topic}
            />
          </div>
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        <section className="flex flex-1 flex-col gap-5">
          <Card className="flex flex-col items-center justify-center gap-4 border-border/60 p-8 shadow-lifted sm:p-12">
            <AnimatePresence mode="wait">
              {isSectionComplete ? (
                <motion.div
                  key="complete"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <SectionComplete total={card.total} onFinish={handleFinish} />
                </motion.div>
              ) : reveal ? (
                // A wrong answer takes over the card, so the learner reads the
                // correct word instead of a small panel below it.
                <motion.div
                  key="result"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex w-full flex-col items-center"
                >
                  <CardResult
                    verdict={verdict ?? 'incorrect'}
                    reveal={reveal}
                    wasRevealed={wasRevealed}
                    remainingCount={remainingWrongCount}
                  />
                </motion.div>
              ) : isCorrect ? (
                // The correct answer is confirmed briefly and never spelled out.
                <motion.div
                  key="correct"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex w-full flex-col items-center"
                >
                  <CorrectFlash total={card.total - card.index - 1} />
                </motion.div>
              ) : (
                <motion.div
                  key="practice"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex w-full flex-col items-center gap-4"
                >
                  <FlashcardFace
                    bangla={card.bangla}
                    category={card.topic}
                    articleHint={card.articleHint}
                    showArticleHint={showArticleHint}
                  />

                  <p
                    lang="bn"
                    className="text-bangla-word text-base text-muted-foreground"
                  >
                    জার্মান শব্দটি বলুন
                  </p>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowArticleHint((current) => !current)}
                    aria-pressed={showArticleHint}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Lightbulb aria-hidden="true" />
                    {showArticleHint ? 'Hide hint' : 'Show article hint'}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          {!reveal && !isCorrect && !isSectionComplete ? (
            <div className="flex flex-col items-center gap-4">
              <MicrophoneButton
                status={speech.status}
                onClick={handleToggleMicrophone}
                interimTranscript={speech.interimTranscript}
                disabled={isSubmitting}
                isHolding={speech.isContinuous}
              />

              <MicStatus status={speech.status} isHolding={speech.isContinuous} />

              <Card className="w-full p-4 shadow-soft">
                <TextAnswerInput
                  onSubmit={(answer) => void submitAnswer(answer)}
                  disabled={isSubmitting}
                  isPrimary={speech.prefersTextInput}
                />

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReveal}
                  className="mt-3 w-full text-muted-foreground hover:text-foreground"
                >
                  <Eye aria-hidden="true" />
                  Show the answer
                </Button>
              </Card>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );


}
