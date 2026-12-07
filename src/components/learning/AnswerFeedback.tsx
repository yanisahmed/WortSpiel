'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, HelpCircle, Volume2, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cancelSpeech, speakGerman } from '@/lib/speech/speechSynthesis';
import type { AnswerReveal, Verdict } from '@/lib/types/session';
import { cn } from '@/lib/utils';

/** Props for the answer feedback panel. */
export type AnswerFeedbackProps = {
  verdict: Verdict;
  reveal: AnswerReveal;
  onTryAgain: () => void;
  onContinue: () => void;
  /** Whether this card was revealed rather than answered. */
  wasRevealed?: boolean;
};

/**
 * The feedback panel shown after an answer.
 *
 * A correct answer shows the German word and advances automatically; a
 * wrong answer shows the word, its pronunciation and an example sentence.
 */
export function AnswerFeedback({
  verdict,
  reveal,
  onTryAgain,
  onContinue,
  wasRevealed = false,
}: AnswerFeedbackProps) {
  const isCorrect = verdict === 'correct';
  const isLowConfidence = verdict === 'low_confidence';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      role="status"
      aria-live="polite"
      className={cn(
        'w-full space-y-4 rounded-2xl border p-5',
        isCorrect
          ? 'border-success/40 bg-success/10'
          : isLowConfidence
            ? 'border-warning/40 bg-warning/10'
            : 'border-warning/40 bg-warning/5',
      )}
    >
      <div className="flex items-center gap-2">
        {isCorrect ? (
          <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
        ) : isLowConfidence ? (
          <HelpCircle className="size-5 text-warning" aria-hidden="true" />
        ) : (
          <XCircle className="size-5 text-warning" aria-hidden="true" />
        )}

        <p className="font-bold">
          {isCorrect
            ? 'Correct!'
            : isLowConfidence
              ? 'Did you mean this?'
              : 'Not quite — here is the correct word'}
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-german-word text-3xl font-extrabold">
          {reveal.article ? `${reveal.article} ${reveal.german}` : reveal.german}
        </p>
        {reveal.pronunciation ? (
          <PronunciationGuide pronunciation={reveal.pronunciation} />
        ) : null}
      </div>

      <HearItButton german={reveal.german} article={reveal.article} />

      {reveal.exampleSentence ? (
        <ExampleSentence
          sentence={reveal.exampleSentence}
          bangla={reveal.exampleBangla}
        />
      ) : null}

      {wasRevealed ? (
        <p className="text-xs text-muted-foreground">
          Showing the answer does not count as mastered — you can try again
          later.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={onTryAgain} className="flex-1">
          Try again
        </Button>
        <Button variant="outline" onClick={onContinue} className="flex-1">
          Continue
        </Button>
      </div>
    </motion.div>
  );
}

/**
 * The phonetic pronunciation guide.
 */
export function PronunciationGuide({ pronunciation }: { pronunciation: string }) {
  return (
    <p className="font-mono text-sm text-muted-foreground">
      <span className="font-sans font-medium">Pronunciation: </span>
      {pronunciation}
    </p>
  );
}

/**
 * The example sentence with its Bangla translation.
 */
export function ExampleSentence({
  sentence,
  bangla,
}: {
  sentence: string;
  bangla?: string;
}) {
  return (
    <div className="space-y-1 rounded-xl bg-background/60 p-3">
      <p className="text-german-word text-sm font-medium">{sentence}</p>
      {bangla ? (
        <p lang="bn" className="text-bangla-word text-sm text-muted-foreground">
          {bangla}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Plays the German pronunciation using the browser's speech synthesis.
 */
export function HearItButton({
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
    <div>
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
        <p className="mt-1.5 text-xs text-muted-foreground">
          Speech playback is not available in this browser. The pronunciation
          guide above shows how to say it.
        </p>
      ) : null}
    </div>
  );
}
