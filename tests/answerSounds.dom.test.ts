import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  closeAudioContext,
  isAudioSupported,
  playSuccessSound,
  unlockAudioOnFirstGesture,
} from '@/lib/speech/answerSounds';

/** A minimal Web Audio API double. */
class FakeAudioParam {
  value = 0;

  setValueAtTime(): void {}

  linearRampToValueAtTime(): void {}
}

class FakeGainNode {
  gain = new FakeAudioParam();

  connect(): void {}
}

class FakeOscillator {
  type = 'sine';

  frequency = new FakeAudioParam();

  connect(): void {}

  start(): void {}

  stop(): void {}
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];

  state: 'running' | 'suspended' = 'running';

  currentTime = 0;

  destination = {};

  oscillators: FakeOscillator[] = [];

  resumed = 0;

  closed = 0;

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createGain(): FakeGainNode {
    return new FakeGainNode();
  }

  async resume(): Promise<void> {
    this.resumed += 1;
    this.state = 'running';
  }

  async close(): Promise<void> {
    this.closed += 1;
  }
}

describe('answerSounds', () => {
  beforeEach(() => {
    FakeAudioContext.instances = [];
    closeAudioContext();
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports whether audio is supported', () => {
    expect(isAudioSupported()).toBe(true);
  });

  it('plays two rising tones for a correct answer', async () => {
    const played = await playSuccessSound();

    expect(played).toBe(true);
    expect(FakeAudioContext.instances).toHaveLength(1);

    const context = FakeAudioContext.instances[0];
    expect(context?.oscillators).toHaveLength(2);
  });

  it('reuses one audio context across sounds', async () => {
    await playSuccessSound();
    await playSuccessSound();

    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it('resumes a suspended context so the sound is heard', async () => {
    // Create the shared context first, then suspend it.
    await playSuccessSound();
    const context = FakeAudioContext.instances[0];
    expect(context).toBeDefined();
    if (context) {
      context.state = 'suspended';
      context.resumed = 0;
    }

    await playSuccessSound();

    expect(context?.resumed).toBeGreaterThan(0);
  });

  it('is silent when the browser has no audio support', async () => {
    vi.stubGlobal('AudioContext', undefined);

    expect(isAudioSupported()).toBe(false);
    expect(await playSuccessSound()).toBe(false);
  });

  it('closes the audio context', async () => {
    await playSuccessSound();
    const context = FakeAudioContext.instances[0];

    closeAudioContext();

    expect(context?.closed).toBe(1);
  });

  it('unlocks the audio context on the first gesture', async () => {
    const unlock = unlockAudioOnFirstGesture();

    window.dispatchEvent(new Event('pointerdown'));

    // The context was created and resumed by the gesture.
    expect(FakeAudioContext.instances).toHaveLength(1);

    unlock();
  });

  it('removes the gesture listener when unlocked', async () => {
    const unlock = unlockAudioOnFirstGesture();
    unlock();

    window.dispatchEvent(new Event('pointerdown'));

    // The listener is gone, so no context was created.
    expect(FakeAudioContext.instances).toHaveLength(0);
  });
});
