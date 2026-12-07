import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSpeechRecognition } from '@/lib/speech/useSpeechRecognition';
import type {
  SpeechRecognitionProvider,
} from '@/lib/speech/SpeechRecognitionProvider';
import type { SpeechProviderEvent } from '@/lib/types/api';

/** A scriptable provider double. */
class FakeProvider implements SpeechRecognitionProvider {
  readonly isSupported = true;

  readonly started: string[] = [];

  stopped = 0;

  aborted = 0;

  private listeners = new Set<(event: SpeechProviderEvent) => void>();

  start(lang: string): void {
    this.started.push(lang);
  }

  stop(): void {
    this.stopped += 1;
  }

  abort(): void {
    this.aborted += 1;
  }

  on(listener: (event: SpeechProviderEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: SpeechProviderEvent): void {
    for (const listener of [...this.listeners]) {
      listener(event);
    }
  }
}

describe('useSpeechRecognition', () => {
  it('starts listening in German and reports the status', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });

    expect(provider.started).toEqual(['de-DE']);
    expect(result.current.status).toBe('listening');
    expect(result.current.canListen).toBe(true);
  });

  it('reports the interim transcript while speaking', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      provider.emit({ type: 'interim', transcript: 'Wass' });
    });

    expect(result.current.interimTranscript).toBe('Wass');
    expect(result.current.status).toBe('listening');
  });

  it('emits the final transcript once and ignores a duplicate result', () => {
    const provider = new FakeProvider();
    const onResult = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider, onResult }),
    );

    act(() => {
      result.current.start();
    });

    const finalEvent: SpeechProviderEvent = {
      type: 'final',
      transcript: 'der Wasser',
      alternatives: ['der Wasser', 'Wasser'],
      confidence: 0.9,
      resultId: 'result-1',
    };

    act(() => {
      provider.emit(finalEvent);
    });
    act(() => {
      provider.emit(finalEvent);
    });

    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith({
      transcript: 'der Wasser',
      alternatives: ['der Wasser', 'Wasser'],
      confidence: 0.9,
      resultId: 'result-1',
    });
    expect(result.current.status).toBe('processing');
  });

  it('maps a permission error to the permission_denied state', () => {
    const provider = new FakeProvider();
    const onError = vi.fn();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider, onError }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      provider.emit({
        type: 'error',
        code: 'not-allowed',
        message: 'denied',
      });
    });

    expect(result.current.status).toBe('permission_denied');
    expect(result.current.prefersTextInput).toBe(true);
    expect(onError).toHaveBeenCalledWith('not-allowed', 'denied');
  });

  it('maps a no-speech error to the no_speech state', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      provider.emit({
        type: 'error',
        code: 'no-speech',
        message: 'nothing heard',
      });
    });

    expect(result.current.status).toBe('no_speech');
  });

  it('maps any other error to the error state', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      provider.emit({ type: 'error', code: 'network', message: 'offline' });
    });

    expect(result.current.status).toBe('error');
  });

  it('aborts the attempt when nothing is heard within the timeout', () => {
    vi.useFakeTimers();
    try {
      const provider = new FakeProvider();
      const { result } = renderHook(() =>
        useSpeechRecognition({ provider, noSpeechTimeoutMs: 500 }),
      );

      act(() => {
        result.current.start();
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });

      expect(provider.aborted).toBe(1);
      expect(result.current.status).toBe('no_speech');
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops the provider on request', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.stop();
    });

    expect(provider.stopped).toBe(1);
  });

  it('resets back to the idle state', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      result.current.reset();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.interimTranscript).toBe('');
  });

  it('reports an unsupported provider without starting it', () => {
    const provider = new FakeProvider();
    const unsupported: SpeechRecognitionProvider = {
      ...provider,
      isSupported: false,
      start: vi.fn(),
      stop: vi.fn(),
      abort: vi.fn(),
      on: vi.fn(() => () => {}),
    };

    const { result } = renderHook(() =>
      useSpeechRecognition({ provider: unsupported }),
    );

    expect(result.current.status).toBe('unsupported');
    expect(result.current.isSupported).toBe(false);

    act(() => {
      result.current.start();
    });

    expect(result.current.status).toBe('unsupported');
    expect(unsupported.start).not.toHaveBeenCalled();
  });

  it('opens the microphone and keeps it open when held', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.hold();
    });

    expect(provider.started).toEqual(['de-DE']);
    expect(result.current.status).toBe('listening');
    expect(result.current.isContinuous).toBe(true);
  });

  it('pauses the microphone when the learner asks for it', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.hold();
    });

    act(() => {
      result.current.toggle();
    });

    expect(provider.aborted).toBe(1);
    expect(result.current.status).toBe('idle');
    expect(result.current.isContinuous).toBe(false);
  });

  it('does not resume after a pause, even when the provider ends', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.hold();
    });

    act(() => {
      result.current.pause();
    });

    act(() => {
      result.current.resume();
    });

    // The learner paused the microphone, so it stays closed.
    expect(provider.started).toHaveLength(1);
  });

  it('resumes the microphone after an answer was graded', () => {
    const provider = new FakeProvider();
    const { result } = renderHook(() =>
      useSpeechRecognition({ provider }),
    );

    act(() => {
      result.current.hold();
    });

    act(() => {
      result.current.reset();
      result.current.resume();
    });

    // The provider was started a second time, so the microphone reopened.
    expect(provider.started).toEqual(['de-DE', 'de-DE']);
    expect(result.current.isContinuous).toBe(true);
  });
});
