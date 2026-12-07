import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { describeSpeechError, isPermissionError, toSpeechErrorCode } from '@/lib/speech/errors';
import { WebSpeechProvider } from '@/lib/speech/WebSpeechProvider';
import type {
  SpeechRecognitionConstructor,
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from '@/lib/speech/SpeechRecognitionProvider';
import type { SpeechProviderEvent } from '@/lib/types/api';

/** A controllable stand-in for the browser's SpeechRecognition. */
class FakeRecognition implements SpeechRecognitionLike {
  lang = '';

  continuous = false;

  interimResults = false;

  maxAlternatives = 1;

  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;

  onerror: ((event: { error?: string; message?: string }) => void) | null = null;

  onend: (() => void) | null = null;

  started = false;

  stopped = false;

  aborted = false;

  start(): void {
    this.started = true;
  }

  stop(): void {
    this.stopped = true;
  }

  abort(): void {
    this.aborted = true;
  }

  /** Emit a recognition result. */
  emitResult(
    results: Array<{
      isFinal: boolean;
      alternatives: Array<{ transcript: string; confidence: number }>;
    }>,
  ): void {
    this.onresult?.({
      resultIndex: 0,
      results: Object.assign(
        results.map((result) => ({
          isFinal: result.isFinal,
          length: result.alternatives.length,
          0: result.alternatives[0] ?? { transcript: '', confidence: 0 },
          ...result.alternatives.reduce<Record<number, unknown>>(
            (accumulator, alternative, alternativeIndex) => {
              accumulator[alternativeIndex] = alternative;
              return accumulator;
            },
            {},
          ),
        })),
        { length: results.length },
      ),
    } as unknown as SpeechRecognitionEventLike);
  }

  /** Emit a recognition error. */
  emitError(error: string, message?: string): void {
    this.onerror?.({ error, message });
  }
}

describe('WebSpeechProvider', () => {
  let instance: FakeRecognition;
  let provider: WebSpeechProvider;
  let events: SpeechProviderEvent[];

  beforeEach(() => {
    instance = new FakeRecognition();
    const Constructor = function () {
      return instance;
    } as unknown as SpeechRecognitionConstructor;

    vi.stubGlobal('window', {
      SpeechRecognition: Constructor,
    });

    provider = new WebSpeechProvider('de-DE');
    events = [];
    provider.on((event) => events.push(event));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports support when the API exists', () => {
    expect(provider.isSupported).toBe(true);
  });

  it('reports no support without the API', () => {
    vi.stubGlobal('window', {});
    expect(provider.isSupported).toBe(false);
  });

  it('configures the recognition for German', () => {
    provider.start();
    expect(instance.lang).toBe('de-DE');
    expect(instance.continuous).toBe(false);
    expect(instance.interimResults).toBe(true);
    expect(instance.maxAlternatives).toBe(3);
    expect(instance.started).toBe(true);
  });

  it('emits interim results', () => {
    provider.start();
    instance.emitResult([
      { isFinal: false, alternatives: [{ transcript: 'was', confidence: 0.4 }] },
    ]);

    const interim = events.find((event) => event.type === 'interim');
    expect(interim).toBeDefined();
    expect(interim && interim.type === 'interim' && interim.transcript).toBe('was');
  });

  it('emits a final result with all alternatives', () => {
    provider.start();
    instance.emitResult([
      {
        isFinal: true,
        alternatives: [
          { transcript: 'Wasser', confidence: 0.9 },
          { transcript: 'Wasser', confidence: 0.7 },
        ],
      },
    ]);

    const final = events.find((event) => event.type === 'final');
    expect(final).toBeDefined();
    if (final && final.type === 'final') {
      expect(final.transcript).toBe('Wasser');
      expect(final.alternatives).toEqual(['Wasser', 'Wasser']);
      expect(final.resultId).toBeTruthy();
    }
  });

  it('gives each final result a distinct id', () => {
    provider.start();
    instance.emitResult([
      { isFinal: true, alternatives: [{ transcript: 'Wasser', confidence: 0.9 }] },
    ]);
    instance.emitResult([
      { isFinal: true, alternatives: [{ transcript: 'Wasser', confidence: 0.9 }] },
    ]);

    const finals = events.filter((event) => event.type === 'final');
    expect(finals).toHaveLength(2);
    if (finals[0]?.type === 'final' && finals[1]?.type === 'final') {
      expect(finals[0].resultId).not.toBe(finals[1].resultId);
    }
  });

  it('emits an error for a not-allowed failure', () => {
    provider.start();
    instance.emitError('not-allowed');

    const error = events.find((event) => event.type === 'error');
    expect(error).toBeDefined();
    expect(error && error.type === 'error' && error.code).toBe('not-allowed');
  });

  it('emits an error for a network failure', () => {
    provider.start();
    instance.emitError('network');

    const error = events.find((event) => event.type === 'error');
    expect(error && error.type === 'error' && error.code).toBe('network');
  });

  it('aborts the previous recognition when restarted', () => {
    provider.start();
    provider.start();
    expect(instance.aborted).toBe(true);
  });

  it('stops the recognition', () => {
    provider.start();
    provider.stop();
    expect(instance.stopped).toBe(true);
  });

  it('unsubscribes listeners', () => {
    const received: SpeechProviderEvent[] = [];
    const unsubscribe = provider.on((event) => received.push(event));
    unsubscribe();

    provider.start();
    instance.emitError('network');

    expect(received).toHaveLength(0);
  });
});

describe('WebSpeechProvider in continuous mode', () => {
  let instances: FakeRecognition[];
  let provider: WebSpeechProvider;
  let events: SpeechProviderEvent[];

  beforeEach(() => {
    instances = [];
    const Constructor = function () {
      const created = new FakeRecognition();
      instances.push(created);
      return created;
    } as unknown as SpeechRecognitionConstructor;

    vi.stubGlobal('window', {
      SpeechRecognition: Constructor,
    });

    provider = new WebSpeechProvider('de-DE', true);
    events = [];
    provider.on((event) => events.push(event));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the browser to keep the session open', () => {
    provider.start();

    expect(instances[0]?.continuous).toBe(true);
    expect(instances[0]?.lang).toBe('de-DE');
    expect(provider.isContinuous).toBe(true);
  });

  it('resumes listening when the browser ends the session', () => {
    provider.start();
    expect(instances).toHaveLength(1);

    // The browser closes the session on its own.
    instances[0]?.onend?.();

    // A new session was started, so the microphone stays open.
    expect(instances).toHaveLength(2);
    expect(instances[1]?.started).toBe(true);
    expect(events.some((event) => event.type === 'end')).toBe(false);
  });

  it('does not resume after the learner aborts', () => {
    provider.start();
    provider.abort();

    expect(instances).toHaveLength(1);
  });
});

describe('speech error helpers', () => {
  it('maps known codes and falls back to unknown', () => {
    expect(toSpeechErrorCode('no-speech')).toBe('no-speech');
    expect(toSpeechErrorCode('network')).toBe('network');
    expect(toSpeechErrorCode('not-allowed')).toBe('not-allowed');
    expect(toSpeechErrorCode('something-else')).toBe('unknown');
    expect(toSpeechErrorCode(undefined)).toBe('unknown');
  });

  it('detects permission errors', () => {
    expect(isPermissionError('not-allowed')).toBe(true);
    expect(isPermissionError('service-not-allowed')).toBe(true);
    expect(isPermissionError('network')).toBe(false);
  });

  it('has a message for every code', () => {
    const codes = [
      'no-speech',
      'aborted',
      'audio-capture',
      'network',
      'not-allowed',
      'service-not-allowed',
      'language-not-supported',
      'unknown',
    ] as const;

    for (const code of codes) {
      expect(describeSpeechError(code).length).toBeGreaterThan(0);
    }
  });
});
