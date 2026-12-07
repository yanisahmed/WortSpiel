'use client';

import { motion } from 'motion/react';
import { Mic, MicOff, Pause, Volume2 } from 'lucide-react';

import type { MicState } from '@/lib/types/api';
import { cn } from '@/lib/utils';

/** Props for the microphone button. */
export type MicrophoneButtonProps = {
  status: MicState;
  disabled?: boolean;
  onClick: () => void;
  /** Interim transcript while the learner is speaking. */
  interimTranscript?: string;
  /**
   * Whether the microphone is being held open between answers.
   *
   * The button then shows a pause symbol, because tapping it stops the
   * microphone rather than starting it.
   */
  isHolding?: boolean;
};

/**
 * The main microphone button.
 *
 * The visual state always matches the text status so the learner never has
 * to guess whether the app is listening.
 */
export function MicrophoneButton({
  status,
  disabled = false,
  onClick,
  interimTranscript,
  isHolding = false,
}: MicrophoneButtonProps) {
  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isCorrect = status === 'correct';
  const isIncorrect = status === 'incorrect' || status === 'low_confidence';
  const isBlocked = status === 'unsupported' || status === 'permission_denied';

  const label = buttonLabel(status, isHolding);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative grid place-items-center">
        {isListening ? <PulseRing /> : null}

        <motion.button
          type="button"
          onClick={onClick}
          disabled={disabled || isBlocked || isProcessing}
          aria-label={label}
          whileTap={{ scale: 0.94 }}
          animate={
            isListening
              ? { scale: [1, 1.06, 1] }
              : { scale: 1 }
          }
          transition={
            isListening
              ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.2 }
          }
          className={cn(
            'relative grid size-24 place-items-center rounded-full text-white shadow-lg transition-colors disabled:opacity-60',
            isListening && 'bg-destructive',
            isProcessing && 'bg-warning',
            isCorrect && 'bg-success',
            isIncorrect && 'bg-warning',
            !isListening &&
              !isProcessing &&
              !isCorrect &&
              !isIncorrect &&
              'bg-primary',
            isBlocked && 'bg-muted text-muted-foreground',
          )}
        >
          {isBlocked ? (
            <MicOff className="size-9" aria-hidden="true" />
          ) : isHolding ? (
            <Pause className="size-9" aria-hidden="true" />
          ) : (
            <Mic className="size-9" aria-hidden="true" />
          )}
        </motion.button>
      </div>

      {isListening && interimTranscript ? (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="max-w-[16rem] truncate text-center text-sm font-medium text-muted-foreground"
        >
          <Volume2 className="mr-1 inline size-3.5" aria-hidden="true" />
          {interimTranscript}
        </motion.p>
      ) : null}
    </div>
  );
}

/**
 * The concentric ring that pulses while the microphone is active.
 */
function PulseRing() {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-destructive/60"
    />
  );
}

/**
 * The accessible label for the microphone button in a given state.
 */
export function buttonLabel(status: MicState, isHolding = false): string {
  switch (status) {
    case 'idle':
      return isHolding
        ? 'Pause the microphone'
        : 'Tap to speak the German word';
    case 'listening':
      return isHolding
        ? 'Pause the microphone'
        : 'Listening — tap to stop';
    case 'processing':
      return 'Checking your answer';
    case 'correct':
      return 'Correct answer';
    case 'incorrect':
      return 'Incorrect answer';
    case 'low_confidence':
      return 'Unclear answer — try again';
    case 'no_speech':
      return 'Nothing was heard — try again';
    case 'permission_denied':
      return 'Microphone access is blocked';
    case 'unsupported':
      return 'Speech input is not supported in this browser';
    case 'error':
      return 'The microphone had a problem';
    default:
      return 'Microphone';
  }
}
