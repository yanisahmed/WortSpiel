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
  /** Whether the microphone is currently held open between answers. */
  isContinuous: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
  /** Toggle the microphone on or off while a section is in progress. */
  toggle: () => void;
  /** Hold the microphone open until the learner pauses it. */
  hold: () => void;
  /** Close the microphone and stop reopening it. */
  pause: () => void;
  /** Reopen the microphone after an answer was graded. */
  resume: () => void;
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
  /**
   * Whether the learner wants the microphone to stay open.
   *
   * This is React state so the component re-renders when the learner pauses
   * or resumes the microphone.
   */
  const [isHolding, setIsHolding] = useState(false);

  const providerRef = useRef<SpeechRecognitionProvider | null>(provider ?? null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const lastResultIdRef = useRef<string | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Whether the learner wants the microphone to stay open.
   *
   * The learner can pause the microphone at any time, so this flag — not the
   * provider state — decides whether the hook resumes listening.
   */
  const isHoldingRef = useRef(false);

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
          // The provider finished on its own. In continuous mode the learner
          // never asked to stop, so the microphone is held open again.
          if (isHoldingRef.current) {
            startRef.current();
          }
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

  // The provider event handler needs to restart the microphone, but the
  // handler is registered before `start` exists, so it reads it through a ref.
  const startRef = useRef(start);
  startRef.current = start;

  const stop = useCallback(() => {
    clearSilenceTimer();
    providerRef.current?.stop();
  }, [clearSilenceTimer]);

  /**
   * Pause the microphone.
   *
   * The learner keeps control: pausing ends the hold, so the provider does
   * not resume on its own.
   */
  const pause = useCallback(() => {
    isHoldingRef.current = false;
    setIsHolding(false);
    clearSilenceTimer();
    providerRef.current?.abort();
    dispatch({ type: 'reset' });
  }, [clearSilenceTimer, dispatch]);

  /**
   * Hold the microphone open between answers.
   *
   * The provider is restarted after every final result until the learner
   * pauses it.
   */
  const hold = useCallback(() => {
    const active = providerRef.current;
    if (!active?.isSupported) {
      dispatch({ type: 'unsupported' });
      return;
    }

    isHoldingRef.current = true;
    setIsHolding(true);
    startRef.current();
  }, [dispatch]);

  /**
   * Resume the microphone after an answer was graded.
   *
   * Unlike `hold` this does not change the learner's intent — it only
   * reopens the microphone that was already being held open.
   */
  const resume = useCallback(() => {
    if (!isHoldingRef.current) {
      return;
    }
    startRef.current();
  }, []);

  /**
   * Toggle the microphone between held open and paused.
   */
  const toggle = useCallback(() => {
    if (isHoldingRef.current) {
      pause();
      return;
    }

    hold();
  }, [hold, pause]);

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
    isContinuous: isHolding,
    start,
    stop,
    reset,
    toggle,
    hold,
    pause,
    resume,
  };
}
