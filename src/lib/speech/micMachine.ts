import type { MicState } from '@/lib/types/api';

/**
 * Events that drive the microphone state machine.
 */
export type MicEvent =
  | { type: 'start' }
  | { type: 'interim' }
  | { type: 'final' }
  | { type: 'permission_denied' }
  | { type: 'unsupported' }
  | { type: 'error' }
  | { type: 'no_speech' }
  | { type: 'reset' }
  | { type: 'correct' }
  | { type: 'incorrect' }
  | { type: 'low_confidence' };

/** The state machine state plus the message shown to the learner. */
export type MicMachineState = {
  status: MicState;
  /** Whether the microphone can currently be used. */
  canListen: boolean;
  /** Whether the text fallback should be the primary interaction. */
  prefersTextInput: boolean;
};

/**
 * Legal transitions. Anything not listed here is rejected, which keeps the
 * machine honest when the browser fires unexpected callbacks.
 */
const TRANSITIONS: Record<MicState, Partial<Record<MicEvent['type'], MicState>>> = {
  idle: {
    start: 'listening',
    unsupported: 'unsupported',
    permission_denied: 'permission_denied',
    error: 'error',
    reset: 'idle',
  },
  listening: {
    interim: 'listening',
    final: 'processing',
    error: 'error',
    no_speech: 'no_speech',
    permission_denied: 'permission_denied',
    reset: 'idle',
  },
  processing: {
    correct: 'correct',
    incorrect: 'incorrect',
    low_confidence: 'low_confidence',
    error: 'error',
    reset: 'idle',
  },
  correct: {
    reset: 'idle',
  },
  incorrect: {
    reset: 'idle',
    start: 'listening',
  },
  low_confidence: {
    reset: 'idle',
    start: 'listening',
  },
  no_speech: {
    reset: 'idle',
    start: 'listening',
  },
  permission_denied: {
    reset: 'idle',
  },
  unsupported: {
    reset: 'unsupported',
  },
  error: {
    reset: 'idle',
    start: 'listening',
  },
};

/** States in which the text field becomes the primary interaction. */
const TEXT_FIRST_STATES: MicState[] = [
  'permission_denied',
  'unsupported',
  'error',
  'no_speech',
];

/**
 * Reduce a microphone event into the next state.
 *
 * Illegal transitions return the current state unchanged.
 */
export function micReducer(
  state: MicMachineState,
  event: MicEvent,
): MicMachineState {
  const next = TRANSITIONS[state.status][event.type];

  if (!next) {
    return state;
  }

  // `unsupported` is sticky: it describes the environment, not a moment.
  if (next === 'unsupported') {
    return {
      status: 'unsupported',
      canListen: false,
      prefersTextInput: true,
    };
  }

  return {
    status: next,
    canListen: next === 'idle' || next === 'listening',
    prefersTextInput: TEXT_FIRST_STATES.includes(next),
  };
}

/** The initial microphone state. */
export const INITIAL_MIC_STATE: MicMachineState = {
  status: 'idle',
  canListen: true,
  prefersTextInput: false,
};

/**
 * Short status copy shown under the microphone button.
 *
 * In continuous mode the copy tells the learner that the microphone stays
 * open and how to stop it.
 */
export function micStatusMessage(
  status: MicState,
  options: { isHolding?: boolean } = {},
): string {
  const { isHolding = false } = options;

  switch (status) {
    case 'idle':
      return isHolding
        ? 'Microphone is open — speak the German word. Tap the mic to pause.'
        : 'Tap the microphone and speak the German word.';
    case 'listening':
      return isHolding
        ? 'Listening… speak the German word. Tap the mic to pause.'
        : 'Listening… speak the German word.';
    case 'processing':
      return 'Checking your answer…';
    case 'correct':
      return 'Correct!';
    case 'incorrect':
      return 'Not quite — here is the correct word.';
    case 'low_confidence':
      return 'Did you mean that? Try once more.';
    case 'no_speech':
      return 'I did not hear anything. Try again or type the word.';
    case 'permission_denied':
      return 'Microphone access is blocked. Type the German word instead.';
    case 'unsupported':
      return 'Speech input is not supported in this browser. Type the German word.';
    case 'error':
      return 'The microphone had a problem. Type the German word instead.';
    default:
      return '';
  }
}
