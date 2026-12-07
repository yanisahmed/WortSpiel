import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cancelSpeech,
  isSpeechSynthesisSupported,
  pickGermanVoice,
  speakGerman,
  spokenForm,
} from '@/lib/speech/speechSynthesis';

/** A minimal voice stand-in. */
function makeVoice(lang: string, name: string): SpeechSynthesisVoice {
  return { lang, name, default: false, localService: true, voiceURI: name };
}

describe('speechSynthesis helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';

      rate = 1;

      pitch = 1;

      voice: SpeechSynthesisVoice | null = null;

      constructor(public text: string) {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefers an exact de-DE voice', () => {
    const voices = [
      makeVoice('de-AT', 'Austrian'),
      makeVoice('de-DE', 'German'),
    ];
    expect(pickGermanVoice(voices)?.lang).toBe('de-DE');
  });

  it('falls back to any German voice', () => {
    const voices = [makeVoice('en-US', 'English'), makeVoice('de-CH', 'Swiss')];
    expect(pickGermanVoice(voices)?.lang).toBe('de-CH');
  });

  it('returns null when no German voice exists', () => {
    expect(pickGermanVoice([makeVoice('en-US', 'English')])).toBeNull();
  });

  it('returns null for an empty voice list', () => {
    expect(pickGermanVoice([])).toBeNull();
  });

  it('reports no support without the API', () => {
    vi.stubGlobal('window', {});
    expect(isSpeechSynthesisSupported()).toBe(false);
  });

  it('cancels the running utterance before speaking', async () => {
    const cancel = vi.fn();
    const speak = vi.fn();
    const utterance = { lang: '', rate: 1, pitch: 1, voice: null };

    vi.stubGlobal('window', {
      speechSynthesis: {
        cancel,
        speak,
        getVoices: () => [makeVoice('de-DE', 'German')],
        onvoiceschanged: null,
      },
      SpeechSynthesisUtterance: class {
        lang = '';
        rate = 1;
        pitch = 1;
        voice: SpeechSynthesisVoice | null = null;
        constructor(public text: string) {}
      },
    });

    await speakGerman('der Wasser');

    expect(cancel).toHaveBeenCalled();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(utterance.lang).toBe('');
  });

  it('does nothing when synthesis is unavailable', async () => {
    vi.stubGlobal('window', {});
    const spoke = await speakGerman('Wasser');
    expect(spoke).toBe(false);
  });

  it('does not speak empty text', async () => {
    vi.stubGlobal('window', {});
    expect(await speakGerman('   ')).toBe(false);
  });

  it('cancels speech safely when unsupported', () => {
    vi.stubGlobal('window', {});
    expect(() => cancelSpeech()).not.toThrow();
  });
});

describe('spokenForm', () => {
  it('includes the article', () => {
    expect(spokenForm('Wasser', 'das')).toBe('das Wasser');
  });

  it('does not repeat an article that is already present', () => {
    expect(spokenForm('das Wasser', 'das')).toBe('das Wasser');
  });

  it('returns the word alone without an article', () => {
    expect(spokenForm('essen')).toBe('essen');
  });

  it('returns an empty string for empty input', () => {
    expect(spokenForm('')).toBe('');
  });
});
