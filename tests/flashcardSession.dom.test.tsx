import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createElement,
  forwardRef,
  type PropsWithChildren,
  type ReactNode,
  type Ref,
} from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FlashcardSession } from '@/components/learning/FlashcardSession';
import { ThemeProvider } from '@/components/theme-provider';
import type { CardPayload } from '@/lib/types/vocabulary';

/**
 * Regression tests for the microphone getting stuck on "Checking your answer…".
 *
 * The original bug: `handleSpeechResult` closed over the first render's
 * `submitAnswer`, which captured the original card index. Card 2 therefore
 * submitted `cardIndex: 0`, the server answered 409, and the microphone was
 * never reset — leaving the UI frozen on "Checking your answer…".
 *
 * The microphone is also held open between answers now, so these tests cover
 * the continuous lifecycle as well.
 */

const push = vi.fn();

// The session component navigates on completion, so the router has to exist.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}));

/** Counts how often the success sound was requested. */
const playSuccessSound = vi.fn(async () => true);

vi.mock('@/lib/speech/answerSounds', () => ({
  playSuccessSound: (...args: unknown[]) => playSuccessSound(...(args as [])),
  unlockAudioOnFirstGesture: () => () => {},
  closeAudioContext: () => {},
}));

/**
 * `AnimatePresence mode="wait"` holds the outgoing subtree until its exit
 * animation finishes. jsdom does not drive those frames, so the practice
 * panel would never mount again. Replacing motion with plain elements keeps
 * the test focused on the speech flow instead of animation timing.
 */
vi.mock('motion/react', () => {
  /** Props that only make sense for the animation library. */
  const ANIMATION_PROPS = new Set([
    'initial',
    'animate',
    'exit',
    'transition',
    'whileTap',
    'whileHover',
    'whileFocus',
    'whileDrag',
    'variants',
    'layout',
    'layoutId',
    'onAnimationComplete',
    'onAnimationStart',
    'custom',
  ]);

  const motion = new Proxy(
    {},
    {
      get(_target, property: string) {
        const tag = property === 'button' ? 'button' : 'div';

        const MockMotion = forwardRef(
          (
            {
              children,
              ...rest
            }: PropsWithChildren<Record<string, unknown>>,
            ref: Ref<unknown>,
          ) => {
            const props: Record<string, unknown> = { ref };

            for (const [key, value] of Object.entries(rest)) {
              if (!ANIMATION_PROPS.has(key)) {
                props[key] = value;
              }
            }

            return createElement(tag, props, children);
          },
        );

        MockMotion.displayName = `Motion${property}`;

        return MockMotion;
      },
    },
  ) as Record<string, unknown>;

  return {
    motion,
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
  };
});

const firstCard: CardPayload = {
  id: 'card-1',
  bangla: 'পানি',
  level: 'A1',
  topic: 'Food & Drinks',
  partOfSpeech: 'noun',
  index: 0,
  total: 8,
};

const secondCard: CardPayload = {
  ...firstCard,
  id: 'card-2',
  bangla: 'অনুগ্রহ করে',
  index: 1,
};

/** A single-card session, used for the completion test. */
const onlyCard: CardPayload = {
  ...firstCard,
  index: 0,
  total: 1,
};

/** The recognition instances created during a test, oldest first. */
const recognitions: FakeRecognition[] = [];

class FakeRecognition {
  lang = '';

  continuous = false;

  interimResults = false;

  maxAlternatives = 1;

  onresult: ((event: unknown) => void) | null = null;

  onerror: ((event: unknown) => void) | null = null;

  onend: (() => void) | null = null;

  constructor() {
    recognitions.push(this);
  }

  start(): void {}

  stop(): void {}

  abort(): void {}

  /** Deliver a final transcript to the provider. */
  emitFinal(transcript: string): void {
    this.onresult?.({
      resultIndex: 0,
      results: Object.assign(
        [
          {
            isFinal: true,
            length: 1,
            0: { transcript, confidence: 0.9 },
          },
        ],
        { length: 1 },
      ),
    });
  }
}

function installSpeechRecognition(): void {
  (window as unknown as Record<string, unknown>).SpeechRecognition =
    FakeRecognition;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition =
    FakeRecognition;
}

/** The answer payload the fake server returns. */
function answerPayload(verdict: 'correct' | 'incorrect', isLastCard = false) {
  return {
    verdict,
    reveal: {
      german: 'Wasser',
      article: 'das',
      pronunciation: 'VA-ser',
      exampleSentence: 'Ich trinke gern Wasser.',
      exampleBangla: 'আমি পানি পান ভালোবাসি।',
    },
    correctCount: verdict === 'correct' ? 1 : 0,
    incorrectCount: verdict === 'incorrect' ? 1 : 0,
    accuracy: verdict === 'correct' ? 1 : 0,
    index: 1,
    total: 8,
    completed: isLastCard,
    nextCard: isLastCard ? undefined : secondCard,
    remainingWrongCount: isLastCard ? 0 : 1,
  };
}

describe('FlashcardSession microphone flow', () => {
  let verdict: 'correct' | 'incorrect' = 'correct';

  /** Every submitted card index, in order. */
  let submittedIndexes: number[] = [];

  /** The card index the server currently expects, mirroring the real API. */
  let serverCardIndex = 0;

  /** Whether the session has only one card, so the answer completes it. */
  let hasSingleCard = false;

  beforeEach(() => {
    recognitions.length = 0;
    verdict = 'correct';
    submittedIndexes = [];
    serverCardIndex = 0;
    hasSingleCard = false;
    playSuccessSound.mockClear();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.includes('/answer')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            cardIndex?: number;
          };
          submittedIndexes.push(body.cardIndex ?? -1);

          // The real API rejects a repeated or stale card index with 409.
          if (body.cardIndex !== serverCardIndex) {
            return {
              ok: false,
              status: 409,
              json: async () => ({
                error: 'This card has already been answered.',
              }),
            } as unknown as Response;
          }

          serverCardIndex += 1;

          return {
            ok: true,
            status: 200,
            json: async () => answerPayload(verdict, hasSingleCard),
          } as unknown as Response;
        }

        return {
          ok: true,
          status: 200,
          json: async () => ({ card: secondCard, completed: false }),
        } as unknown as Response;
      }),
    );

    installSpeechRecognition();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderSession(card: CardPayload = firstCard) {
    return render(
      <ThemeProvider>
        <FlashcardSession sessionId="session-1" initialCard={card} />
      </ThemeProvider>,
    );
  }

  /** Speak a final transcript into the newest recognition instance. */
  async function speak(transcript: string) {
    await act(async () => {
      recognitions[recognitions.length - 1]?.emitFinal(transcript);
    });
  }

  /** The microphone must not be stuck in the processing state. */
  async function expectMicNotStuck() {
    await waitFor(
      () => {
        expect(screen.getByRole('status')).not.toHaveTextContent(
          /checking your answer/i,
        );
      },
      { timeout: 3000 },
    );
  }

  it('opens the microphone automatically when the section starts', async () => {
    renderSession();

    // No tap needed — the microphone is already listening.
    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    expect(
      screen.getByRole('button', { name: /pause the microphone/i }),
    ).toBeInTheDocument();
  });

  it('keeps the microphone open between answers', async () => {
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });

    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The next card loads and the microphone is still held open, so the
    // button offers a pause rather than a start.
    await waitFor(
      () => {
        expect(
          screen.getByRole('button', { name: /pause the microphone/i }),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });

  it('stops listening when the learner pauses the microphone', async () => {
    const user = userEvent.setup();
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });

    await user.click(
      screen.getByRole('button', { name: /pause the microphone/i }),
    );

    // Paused — the button offers to start again.
    await waitFor(
      () => {
        expect(
          screen.getByRole('button', { name: /tap to speak the german word/i }),
        ).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it('submits the current card index on the second card and frees the microphone', async () => {
    renderSession();

    // --- Card 1: correct spoken answer ---
    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });

    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The auto-advance moves the session to card 2.
    await waitFor(
      () => {
        expect(screen.getByText(/অনুগ্রহ করে/)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    // --- Card 2: correct spoken answer ---
    await waitFor(() => expect(recognitions.length).toBeGreaterThan(1), {
      timeout: 3000,
    });

    await speak('bitte');

    // Card 2 must submit cardIndex 1, never the stale 0.
    await waitFor(() => expect(submittedIndexes).toEqual([0, 1]), {
      timeout: 3000,
    });

    // And the microphone must not stay stuck on "Checking your answer…".
    await expectMicNotStuck();
  });

  it('frees the microphone when the second card answer is wrong', async () => {
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });
    await waitFor(
      () => {
        expect(screen.getByText(/অনুগ্রহ করে/)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    verdict = 'incorrect';

    await waitFor(() => expect(recognitions.length).toBeGreaterThan(1), {
      timeout: 3000,
    });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0, 1]), {
      timeout: 3000,
    });

    // A wrong answer leaves "processing" and shows the correct word in place
    // of the card. There is no "Try again" button — the lesson moves on.
    await expectMicNotStuck();
    expect(screen.getByText(/not quite/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /try again/i }),
    ).not.toBeInTheDocument();
  });

  it('recovers from a stale card submission and frees the microphone', async () => {
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });
    await waitFor(
      () => {
        expect(screen.getByText(/অনুগ্রহ করে/)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    // The server rejects a repeated index with 409 — the deployed failure.
    serverCardIndex = 0;

    await waitFor(() => expect(recognitions.length).toBeGreaterThan(1), {
      timeout: 3000,
    });
    await speak('bitte');

    await waitFor(() => expect(submittedIndexes).toEqual([0, 1]), {
      timeout: 3000,
    });

    // Even after the 409 the microphone must leave the processing state.
    await expectMicNotStuck();
  });

  it('plays a sound when the answer is correct', async () => {
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    await waitFor(() => expect(playSuccessSound).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
  });

  it('plays no sound when the answer is wrong', async () => {
    verdict = 'incorrect';
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    await expectMicNotStuck();
    expect(playSuccessSound).not.toHaveBeenCalled();
  });

  it('shows a completion message after the last card', async () => {
    hasSingleCard = true;
    renderSession(onlyCard);

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('Wasser');

    await waitFor(
      () => {
        expect(screen.getByText(/section complete/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // The learner is offered a way to the results.
    expect(
      screen.getByRole('button', { name: /see my results/i }),
    ).toBeInTheDocument();
  });

  it('never shows the answer when the answer is correct', async () => {
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('Wasser');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // A short confirmation, but never the German word.
    await waitFor(
      () => {
        expect(screen.getByText(/correct!/i)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(screen.queryByText(/Wasser/)).not.toBeInTheDocument();
  });

  it('shows the answer in place of the card when the answer is wrong', async () => {
    verdict = 'incorrect';
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The correct word replaces the card, and the Bangla prompt is gone.
    await waitFor(
      () => {
        const matches = screen.getAllByText((_content, element) =>
          (element?.textContent ?? '').includes('Wasser'),
        );
        expect(matches.length).toBeGreaterThan(0);
      },
      { timeout: 3000 },
    );
    // The card prompt is gone — the result replaced it.
    expect(
      screen.queryByText('পানি', { selector: '.text-bangla-word.text-center' }),
    ).not.toBeInTheDocument();
  });

  it('moves on by itself after a wrong answer', async () => {
    verdict = 'incorrect';
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The next card arrives without the learner pressing anything.
    await waitFor(
      () => {
        expect(screen.getByText(/অনুগ্রহ করে/)).toBeInTheDocument();
      },
      { timeout: 8000 },
    );
  });

  it('never renders a separate feedback panel below the card', async () => {
    verdict = 'incorrect';
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The old bottom panel offered "Try again" and "Continue". Both are gone.
    expect(
      screen.queryByRole('button', { name: /try again/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^continue$/i }),
    ).not.toBeInTheDocument();
  });

  it('tells the learner that a wrong word will come back', async () => {
    verdict = 'incorrect';
    renderSession();

    await waitFor(() => expect(recognitions.length).toBe(1), { timeout: 3000 });
    await speak('quatsch');

    await waitFor(() => expect(submittedIndexes).toEqual([0]), {
      timeout: 3000,
    });

    // The server reported one word still to be said correctly.
    await waitFor(
      () => {
        expect(screen.getByText(/will come back later/i)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });
});
