/**
 * German text-to-speech helpers built on the browser SpeechSynthesis API.
 *
 * Voice preference order: an exact `de-DE` voice, then any `de-*` voice,
 * then the browser default.
 */

/** Options for speaking a German word or sentence. */
export type SpeakOptions = {
  lang?: string;
  rate?: number;
  pitch?: number;
};

/** Whether SpeechSynthesis is available in this environment. */
export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Pick the best German voice from the available list.
 */
export function pickGermanVoice(
  voices: SpeechSynthesisVoice[],
  lang = 'de-DE',
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }

  const target = lang.toLowerCase();
  const base = target.split('-')[0] ?? 'de';

  const exact = voices.find((voice) => voice.lang?.toLowerCase() === target);
  if (exact) {
    return exact;
  }

  const sameLanguage = voices.find((voice) =>
    voice.lang?.toLowerCase().startsWith(base),
  );
  if (sameLanguage) {
    return sameLanguage;
  }

  return null;
}

/**
 * Voices can load asynchronously; wait briefly for the list to populate.
 */
export function waitForVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (!isSpeechSynthesisSupported()) {
      resolve([]);
      return;
    }

    const existing = window.speechSynthesis.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    };

    window.speechSynthesis.onvoiceschanged = finish;
    window.setTimeout(finish, timeoutMs);
  });
}

/**
 * Speak German text. Returns false when synthesis is unavailable.
 *
 * Any running utterance is cancelled first so repeated taps do not queue up.
 */
export async function speakGerman(
  text: string,
  options: SpeakOptions = {},
): Promise<boolean> {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return false;
  }

  const synthesis = window.speechSynthesis;
  synthesis.cancel();

  const voices = await waitForVoices();
  const voice = pickGermanVoice(voices, options.lang ?? 'de-DE');

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = options.lang ?? 'de-DE';
  utterance.rate = options.rate ?? 0.9;
  utterance.pitch = options.pitch ?? 1;
  if (voice) {
    utterance.voice = voice;
  }

  synthesis.speak(utterance);
  return true;
}

/** Cancel any running speech. */
export function cancelSpeech(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Build the spoken form of a vocabulary item, including its article.
 */
export function spokenForm(german: string, article?: string): string {
  const word = german.trim();
  if (!word) {
    return '';
  }
  if (!article) {
    return word;
  }
  if (/^(der|die|das)\s+/i.test(word)) {
    return word;
  }
  return `${article} ${word}`;
}
