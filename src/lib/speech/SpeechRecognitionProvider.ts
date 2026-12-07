import type { SpeechProviderEvent } from '@/lib/types/api';

/**
 * Contract every speech-to-text implementation must satisfy.
 *
 * The MVP ships `WebSpeechProvider` (browser Web Speech API). A future
 * cloud provider only has to implement this interface — no UI changes.
 */
export interface SpeechRecognitionProvider {
  /** Whether the provider can run in the current environment. */
  readonly isSupported: boolean;

  /**
   * Whether the provider resumes listening on its own.
   *
   * A continuous provider keeps the microphone open between answers, so the
   * learner can speak the next word without tapping the button again.
   */
  readonly isContinuous?: boolean;

  /** Start listening. `lang` is a BCP-47 tag, e.g. `de-DE`. */
  start(lang: string): void;

  /** Stop listening and flush pending results. */
  stop(): void;

  /** Abort listening and discard pending results. */
  abort(): void;

  /** Subscribe to provider events. Returns an unsubscribe function. */
  on(listener: (event: SpeechProviderEvent) => void): () => void;
}

/**
 * The Web Speech API surface we rely on. Declared minimally so the provider
 * can be tested with a small double.
 */
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly 0: {
    readonly transcript: string;
    readonly confidence: number;
  };
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    readonly [index: number]: SpeechRecognitionResultLike;
  };
}

/** Constructor shape for the Web Speech API. */
export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
