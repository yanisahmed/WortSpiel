import { describe, expect, it } from 'vitest';

import {
  INITIAL_MIC_STATE,
  micReducer,
  micStatusMessage,
  type MicMachineState,
} from '@/lib/speech/micMachine';

/** Apply a sequence of events to the initial state. */
function run(events: Parameters<typeof micReducer>[1][]): MicMachineState {
  return events.reduce(micReducer, INITIAL_MIC_STATE);
}

describe('micReducer', () => {
  it('starts idle', () => {
    expect(INITIAL_MIC_STATE.status).toBe('idle');
    expect(INITIAL_MIC_STATE.canListen).toBe(true);
  });

  it('moves from idle to listening', () => {
    const state = micReducer(INITIAL_MIC_STATE, { type: 'start' });
    expect(state.status).toBe('listening');
    expect(state.canListen).toBe(true);
  });

  it('moves from listening to processing on a final result', () => {
    const state = run([{ type: 'start' }, { type: 'final' }]);
    expect(state.status).toBe('processing');
  });

  it('reaches the correct state', () => {
    const state = run([
      { type: 'start' },
      { type: 'final' },
      { type: 'correct' },
    ]);
    expect(state.status).toBe('correct');
  });

  it('reaches the incorrect state', () => {
    const state = run([
      { type: 'start' },
      { type: 'final' },
      { type: 'incorrect' },
    ]);
    expect(state.status).toBe('incorrect');
  });

  it('reaches the low confidence state', () => {
    const state = run([
      { type: 'start' },
      { type: 'final' },
      { type: 'low_confidence' },
    ]);
    expect(state.status).toBe('low_confidence');
  });

  it('handles the no-speech timeout', () => {
    const state = run([{ type: 'start' }, { type: 'no_speech' }]);
    expect(state.status).toBe('no_speech');
  });

  it('handles a permission denial', () => {
    const state = micReducer(INITIAL_MIC_STATE, { type: 'permission_denied' });
    expect(state.status).toBe('permission_denied');
    expect(state.canListen).toBe(false);
    expect(state.prefersTextInput).toBe(true);
  });

  it('treats the unsupported state as sticky', () => {
    const unsupported = micReducer(INITIAL_MIC_STATE, {
      type: 'unsupported',
    });
    expect(unsupported.status).toBe('unsupported');
    expect(unsupported.prefersTextInput).toBe(true);

    const afterReset = micReducer(unsupported, { type: 'reset' });
    expect(afterReset.status).toBe('unsupported');
  });

  it('rejects an illegal transition', () => {
    const idle = INITIAL_MIC_STATE;
    // "correct" cannot happen while idle.
    const state = micReducer(idle, { type: 'correct' });
    expect(state).toBe(idle);
  });

  it('rejects starting while already processing', () => {
    const processing = run([{ type: 'start' }, { type: 'final' }]);
    const state = micReducer(processing, { type: 'start' });
    expect(state).toBe(processing);
  });

  it('allows retrying after an incorrect answer', () => {
    const incorrect = run([
      { type: 'start' },
      { type: 'final' },
      { type: 'incorrect' },
    ]);
    const retry = micReducer(incorrect, { type: 'start' });
    expect(retry.status).toBe('listening');
  });

  it('resets back to idle', () => {
    const state = run([
      { type: 'start' },
      { type: 'final' },
      { type: 'correct' },
      { type: 'reset' },
    ]);
    expect(state.status).toBe('idle');
  });

  it('keeps listening on an interim result', () => {
    const state = run([{ type: 'start' }, { type: 'interim' }]);
    expect(state.status).toBe('listening');
  });
});

describe('micStatusMessage', () => {
  it('has a message for every state', () => {
    const states = [
      'idle',
      'listening',
      'processing',
      'correct',
      'incorrect',
      'low_confidence',
      'no_speech',
      'permission_denied',
      'unsupported',
      'error',
    ] as const;

    for (const state of states) {
      expect(micStatusMessage(state).length).toBeGreaterThan(0);
    }
  });
});
