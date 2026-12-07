import type { SpeechErrorCode } from '@/lib/types/api';

/**
 * Friendly, learner-facing explanations for every error the Web Speech API
 * can report. The copy stays short and never blames the learner.
 */
const ERROR_MESSAGES: Record<SpeechErrorCode, string> = {
  'no-speech': 'I did not hear anything. Tap the microphone and try again.',
  aborted: 'Listening stopped. Tap the microphone to continue.',
  'audio-capture': 'No microphone was found. You can type the word instead.',
  network: 'Speech recognition needs a network connection. You can type the word instead.',
  'not-allowed':
    'Microphone access is blocked. Allow it in your browser settings, or type the word instead.',
  'service-not-allowed':
    'The speech service is unavailable in this browser. You can type the word instead.',
  'language-not-supported':
    'German speech recognition is not available here. You can type the word instead.',
  unknown: 'Something went wrong with the microphone. You can type the word instead.',
};

/** Map a raw browser error code onto a known error code. */
export function toSpeechErrorCode(raw: string | undefined): SpeechErrorCode {
  switch (raw) {
    case 'no-speech':
    case 'aborted':
    case 'audio-capture':
    case 'network':
    case 'not-allowed':
    case 'service-not-allowed':
    case 'language-not-supported':
      return raw;
    default:
      return 'unknown';
  }
}

/** Human-readable explanation for a speech error code. */
export function describeSpeechError(code: SpeechErrorCode): string {
  return ERROR_MESSAGES[code];
}

/**
 * Whether the given error means the learner denied microphone permission.
 */
export function isPermissionError(code: SpeechErrorCode): boolean {
  return code === 'not-allowed' || code === 'service-not-allowed';
}
