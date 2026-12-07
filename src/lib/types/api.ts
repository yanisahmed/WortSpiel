import type { CardPayload } from './vocabulary';

/**
 * Microphone lifecycle states.
 *
 * `unsupported` is detected once on mount; `permission_denied` follows a
 * `not-allowed` recognition error.
 */
export type MicState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'correct'
  | 'incorrect'
  | 'low_confidence'
  | 'no_speech'
  | 'permission_denied'
  | 'unsupported'
  | 'error';

/** Error codes the Web Speech API can report. */
export type SpeechErrorCode =
  | 'no-speech'
  | 'aborted'
  | 'audio-capture'
  | 'network'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'language-not-supported'
  | 'unknown';

/** Events emitted by a speech recognition provider. */
export type SpeechProviderEvent =
  | { type: 'interim'; transcript: string }
  | {
      type: 'final';
      transcript: string;
      confidence: number;
      alternatives: string[];
      resultId: string;
    }
  | { type: 'error'; code: SpeechErrorCode; message: string }
  | { type: 'end' };

/** Request payload for creating a session. */
export type CreateSessionRequest = {
  level: string;
  topic?: string;
  count?: number;
  mode?: string;
};

/** Response payload for creating a session. */
export type CreateSessionResponse = {
  sessionId: string;
  card: CardPayload;
  total: number;
};
