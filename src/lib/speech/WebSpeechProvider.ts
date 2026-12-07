import type { SpeechProviderEvent } from '@/lib/types/api';

import { toSpeechErrorCode } from './errors';
import type {
  SpeechRecognitionConstructor,
  SpeechRecognitionLike,
} from './SpeechRecognitionProvider';

/**
 * Speech recognition backed by the browser's Web Speech API.
 *
 * All browser API access is confined to this file so the rest of the app
 * stays testable and so a cloud provider can replace it later.
 */
export class WebSpeechProvider {
  private recognition: SpeechRecognitionLike | null = null;

  private readonly listeners = new Set<(event: SpeechProviderEvent) => void>();

  private readonly lang: string;

  private resultCounter = 0;

  constructor(lang = 'de-DE') {
    this.lang = lang;
  }

  /** Resolve the Web Speech API constructor from the global scope. */
  static getConstructor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') {
      return null;
    }

    const scope = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
  }

  get isSupported(): boolean {
    return WebSpeechProvider.getConstructor() !== null;
  }

  start(lang: string = this.lang): void {
    const Constructor = WebSpeechProvider.getConstructor();
    if (!Constructor) {
      this.emit({ type: 'error', code: 'service-not-allowed', message: 'unsupported' });
      return;
    }

    // A previous instance would otherwise fire its own `onend`.
    this.abort();

    const recognition = new Constructor();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event) => {
      this.handleResult(event);
    };

    recognition.onerror = (event) => {
      const code = toSpeechErrorCode(event.error);
      this.emit({ type: 'error', code, message: event.message ?? code });
    };

    recognition.onend = () => {
      this.emit({ type: 'end' });
    };

    this.recognition = recognition;

    try {
      recognition.start();
    } catch {
      // Starting twice throws; treat it as an aborted attempt.
      this.emit({ type: 'error', code: 'aborted', message: 'aborted' });
    }
  }

  stop(): void {
    try {
      this.recognition?.stop();
    } catch {
      // Ignore: the browser may already have ended the session.
    }
  }

  abort(): void {
    const recognition = this.recognition;
    this.recognition = null;
    if (!recognition) {
      return;
    }

    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;

    try {
      recognition.abort();
    } catch {
      // Ignore: aborting an already-stopped session is harmless.
    }
  }

  on(listener: (event: SpeechProviderEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private handleResult(event: {
    resultIndex: number;
    results: { length: number; [index: number]: {
      isFinal: boolean;
      length: number;
      0: { transcript: string; confidence: number };
    } };
  }): void {
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result) {
        continue;
      }

      const best = result[0];
      if (!best) {
        continue;
      }

      if (!result.isFinal) {
        this.emit({ type: 'interim', transcript: best.transcript });
        continue;
      }

      const alternatives: string[] = [];
      const resultItem = result as unknown as {
        length: number;
        [index: number]: { transcript: string; confidence: number } | undefined;
      };
      for (let altIndex = 0; altIndex < resultItem.length; altIndex += 1) {
        const alternative = resultItem[altIndex];
        if (alternative) {
          alternatives.push(alternative.transcript);
        }
      }

      this.resultCounter += 1;

      this.emit({
        type: 'final',
        transcript: best.transcript,
        confidence: typeof best.confidence === 'number' ? best.confidence : 0,
        alternatives,
        resultId: `${Date.now()}-${this.resultCounter}`,
      });
    }
  }

  private emit(event: SpeechProviderEvent): void {
    for (const listener of [...this.listeners]) {
      listener(event);
    }
  }
}
