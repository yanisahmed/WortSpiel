'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, HelpCircle, Volume2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cancelSpeech, speakGerman } from '@/lib/speech/speechSynthesis';
import type { AnswerReveal, Verdict } from '@/lib/types/session';
import { cn } from '@/lib/utils';

/** Props for the card-level result. */
export type CardResultProps = {
  verdict: Verdict;
  reveal: AnswerReveal;
  /** Whether the learner revealed the answer instead of saying it. */
  wasRevealed?: boolean;
  /** How many words still have to be said correctly. */
  remainingCount?: number;
};

/**
 * The result of an answer, shown in place of the card face.
 *
 * A correct answer is never shown — the lesson moves straight on. This
 * panel only appears for a wrong answer, and it replaces the card so the
 * learner reads the correct word instead of a small panel below it.
 */
export function CardResult({
  verdict,
  reveal,
  wasRevealed = false,
  remainingCount = 0,
}: CardResultProps) {
  const isLowConfidence = verdict === 'low_confidence';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      role="status"
      aria-live="polite"
      data-testid="card-result"
      className={cn(
        'flex w-full flex-col items-center gap-4',
        isLowConfidence ? 'text-warning' : 'text-destructive',
      )}
    >
      <div className="flex items-center gap-2">
        {isLowConfidence ? (
          <HelpCircle className="size-6" aria-hidden="true" />
        ) : (
          <XCircle className="size-6" aria-hidden="true" />
        )}

        <p className="text-base font-bold">
          {wasRevealed
            ? 'Here is the answer'
            : isLowConfidence
              ? 'Did you mean this?'
              : 'Not quite'}
        </p>
      </div>

      <p
        data-testid="card-result-word"
        className="text-german-word text-center text-4xl font-extrabold sm:text-5xl"
      >
        {reveal.article ? `${reveal.article} ${reveal.german}` : reveal.german}
      </p>

      {reveal.pronunciation ? (
        <p className="font-mono text-sm text-muted-foreground">
          <span className="font-sans font-medium">Pronunciation: </span>
          {reveal.pronunciation}
        </p>
      ) : null}

      <HearItButton german={reveal.german} article={reveal.article} />

      {reveal.exampleSentence ? (
        <div className="w-full space-y-1 rounded-xl bg-muted/40 p-3 text-center">
          <p className="text-german-word text-sm font-medium">
            {reveal.exampleSentence}
          </p>
          {reveal.exampleBangla ? (
            <p lang="bn" className="text-bangla-word text-sm text-muted-foreground">
              {reveal.exampleBangla}
            </p>
          ) : null}
        </div>
      ) : null}

      {remainingCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          This word will come back later — it will not be counted as learned
          yet.
        </p>
      ) : null}
    </motion.div>
  );
}

/**
 * Plays the German pronunciation using the browser's speech synthesis.
 */
function HearItButton({
  german,
  article,
}: {
  german: string;
  article?: string;
}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);

  async function handleSpeak() {
    cancelSpeech();
    setIsSpeaking(true);

    const text = article ? `${article} ${german}` : german;
    const spoke = await speakGerman(text);

    setIsSpeaking(false);
    if (!spoke) {
      setIsUnavailable(true);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => void handleSpeak()}
        disabled={isSpeaking}
      >
        <Volume2 aria-hidden="true" />
        {isSpeaking ? 'Playing…' : 'Hear it in German'}
      </Button>
      {isUnavailable ? (
        <p className="text-xs text-muted-foreground">
          Speech playback is not available in this browser.
        </p>
      ) : null}
    </div>
  );
}

/**
 * The success state shown for a moment after a correct answer.
 *
 * It replaces the card face briefly, so the learner sees the confirmation
 * without the answer being spelled out.
 */
export function CorrectFlash({ total }: { total: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.25 }}
      role="status"
      aria-live="polite"
      data-testid="correct-flash"
      className="flex flex-col items-center gap-3 text-success"
    >
      <CheckCircle2 className="size-14" aria-hidden="true" />
      <p className="text-lg font-extrabold">Correct!</p>
      {total > 0 ? (
        <p className="text-xs text-muted-foreground">{total} words left</p>
      ) : null}
    </motion.div>
  );
}
