/**
 * Short confirmation sounds for graded answers.
 *
 * The tones are synthesized with the Web Audio API, so there are no audio
 * files to download and nothing is uploaded anywhere. Every function is
 * silent when the browser has no audio support, so the lesson never breaks
 * because of a missing sound.
 */

/** The sound played when an answer is correct. */
export type SuccessSound = 'correct';

/** Whether the Web Audio API is available in this environment. */
export function isAudioSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.AudioContext !== 'undefined'
  );
}

/**
 * The audio context, created lazily on the first sound.
 *
 * Browsers block audio that starts before a user gesture, so the context is
 * only created when a sound is actually requested.
 */
let audioContext: AudioContext | null = null;

/**
 * Get the shared audio context, creating it on first use.
 *
 * Returns null when the browser has no Web Audio support.
 */
function getAudioContext(): AudioContext | null {
  if (!isAudioSupported()) {
    return null;
  }

  if (!audioContext) {
    const Constructor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!Constructor) {
      return null;
    }

    audioContext = new Constructor();
  }

  return audioContext;
}

/**
 * Resume the audio context after the browser suspended it.
 *
 * Chrome suspends the context until the user interacts with the page, so a
 * sound requested outside a gesture would otherwise be silent.
 */
async function resumeContext(context: AudioContext): Promise<void> {
  if (context.state === 'suspended') {
    try {
      await context.resume();
    } catch {
      // Ignore: the sound is best-effort.
    }
  }
}

/**
 * Play one tone.
 *
 * The tone fades in and out so it does not click at the edges.
 */
async function playTone(
  context: AudioContext,
  frequency: number,
  startOffsetSeconds: number,
  durationSeconds: number,
  gain: number,
): Promise<void> {
  const startTime = context.currentTime + startOffsetSeconds;
  const endTime = startTime + durationSeconds;

  const oscillator = context.createOscillator();
  const envelope = context.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startTime);

  // A short fade avoids the click a hard stop would produce.
  envelope.gain.setValueAtTime(0, startTime);
  envelope.gain.linearRampToValueAtTime(gain, startTime + 0.015);
  envelope.gain.setValueAtTime(gain, endTime - 0.06);
  envelope.gain.linearRampToValueAtTime(0, endTime);

  oscillator.connect(envelope);
  envelope.connect(context.destination);

  oscillator.start(startTime);
  oscillator.stop(endTime);
}

/**
 * Play the confirmation sound for a correct answer.
 *
 * A rising two-note chime. Returns false when the sound could not be played,
 * which is never an error the learner needs to see.
 */
export async function playSuccessSound(): Promise<boolean> {
  const context = getAudioContext();
  if (!context) {
    return false;
  }

  await resumeContext(context);

  try {
    // A major sixth, rising — it reads as "yes" without being musical.
    await playTone(context, 587.33, 0, 0.18, 0.18);
    await playTone(context, 880, 0.1, 0.26, 0.16);
    return true;
  } catch {
    return false;
  }
}

/**
 * Close the shared audio context.
 *
 * Used when the lesson ends so the browser can release the audio device.
 */
export function closeAudioContext(): void {
  if (audioContext) {
    void audioContext.close().catch(() => {
      // Ignore: closing an already-closed context is harmless.
    });
    audioContext = null;
  }
}

/**
 * Unlock the audio context on the learner's first interaction.
 *
 * Browsers block audio until the page has seen a user gesture. The
 * microphone opens on its own, so the first correct answer can arrive
 * before any click — this makes sure the context is running by then.
 *
 * Returns a cleanup function that removes the listener.
 */
export function unlockAudioOnFirstGesture(): () => void {
  if (typeof window === 'undefined' || !isAudioSupported()) {
    return () => {};
  }

  const unlock = () => {
    const context = getAudioContext();
    if (context) {
      void resumeContext(context);
    }
  };

  // `pointerdown` fires before `click`, so the context is ready in time.
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}
