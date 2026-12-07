'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { MicState, SpeechErrorCode, SpeechProviderEvent } from '@/lib/types/api';

import { isPermissionError } from './errors';
import {
  INITIAL_MIC_STATE,
  micReducer,
  type MicMachineState,
  type MicEvent,
} from './micMachine';
import type { SpeechRecognitionProvider } from './SpeechRecognitionProvider';
import { WebSpeechProvider } from './WebSpeechProvider';

/** Result handed to the caller when a final transcript is recognized. */
export type SpeechResult = {
  transcript: string;
  alternatives: string[];
  confidence: number;
  resultId: string;
};

type UseSpeechRecognitionOptions = {
  provider?: SpeechRecognitionProvider;
  lang?: string;
  /** Called once when a final transcript is available. */
  onResult?: (result: SpeechResult) => void;
  /** Called for every provider error. */
  onError?: (code: SpeechErrorCode, message: string) => void;
  /** Milliseconds of silence before the attempt is abandoned. */
  noSpeechTimeoutMs?: number;
};

type UseSpeechRecognition = {
  status: MicState;
  interimTranscript: string;
  canListen: boolean;
  prefersTextInput: boolean;
  isSupported: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
};

/**
 * Bind a speech recognition provider to the microphone state machine.
 *
 * The hook owns the provider lifecycle, the silence timeout and the guard
 * that makes sure a duplicated final result is only reported once.
 */
export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions = {},
): UseSpeechRecognition {
  const {
    provider,
    lang = 'de-DE',
    onResult,
    onError,
    noSpeechTimeoutMs = 6000,
  } = options;

  const [state, setState] = useState<MicMachineState>(INITIAL_MIC_STATE);
  const [interimTranscript, setInterimTranscript] = useState('');

  const providerRef = useRef<SpeechRecognitionProvider | null>(provider ?? null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const lastResultIdRef = useRef<string | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  onResultRef.current = onResult;
  onErrorRef.current = onError;

  const dispatch = useCallback((event: MicEvent) => {
    setState((current) => micReducer(current, event));
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // Create the default provider lazily so server rendering stays safe.
  useEffect(() => {
    if (!providerRef.current) {
      providerRef.current = new WebSpeechProvider(lang);
    }
  }, [lang]);

  // Detect an unsupported environment once, on mount.
  useEffect(() => {
    const active = providerRef.current;
    if (active && !active.isSupported) {
      dispatch({ type: 'unsupported' });
    }
  }, [dispatch]);

  useEffect(() => {
    const active = providerRef.current;
    if (!active) {
      return;
    }

    const handleEvent = (event: SpeechProviderEvent) => {
      switch (event.type) {
        case 'interim': {
          setInterimTranscript(event.transcript);
          dispatch({ type: 'interim' });
          break;
        }
        case 'final': {
          clearSilenceTimer();
          setInterimTranscript('');

          // Duplicate finals from the browser must not trigger a second answer.
          if (lastResultIdRef.current === event.resultId) {
            break;
          }
          lastResultIdRef.current = event.resultId;

          dispatch({ type: 'final' });
          onResultRef.current?.({
            transcript: event.transcript,
            alternatives: event.alternatives,
            confidence: event.confidence,
            resultId: event.resultId,
          });
          break;
        }
        case 'error': {
          clearSilenceTimer();
          setInterimTranscript('');
          if (isPermissionError(event.code)) {
            dispatch({ type: 'permission_denied' });
          } else if (event.code === 'no-speech') {
            dispatch({ type: 'no_speech' });
          } else {
            dispatch({ type: 'error' });
          }
          onErrorRef.current?.(event.code, event.message);
          break;
        }
        case 'end': {
          // The provider finished on its own; nothing to do beyond cleanup.
          break;
        }
      }
    };

    return active.on(handleEvent);
  }, [clearSilenceTimer, dispatch]);

  // Clear any pending timer when the component unmounts.
  useEffect(() => clearSilenceTimer, [clearSilenceTimer]);

  const start = useCallback(() => {
    const active = providerRef.current;
    if (!active) {
      return;
    }
    if (!active.isSupported) {
      dispatch({ type: 'unsupported' });
      return;
    }

    setInterimTranscript('');
    lastResultIdRef.current = null;
    dispatch({ type: 'start' });

    active.start(lang);

    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      dispatch({ type: 'no_speech' });
      active.abort();
    }, noSpeechTimeoutMs);
  }, [clearSilenceTimer, dispatch, lang, noSpeechTimeoutMs]);

  const stop = useCallback(() => {
    clearSilenceTimer();
    providerRef.current?.stop();
  }, [clearSilenceTimer]);

  const reset = useCallback(() => {
    clearSilenceTimer();
    setInterimTranscript('');
    dispatch({ type: 'reset' });
  }, [clearSilenceTimer, dispatch]);

  return {
    status: state.status,
    interimTranscript,
    canListen: state.canListen,
    prefersTextInput: state.prefersTextInput,
    isSupported: state.status !== 'unsupported',
    start,
    stop,
    reset,
  };
}
