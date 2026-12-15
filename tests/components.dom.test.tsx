import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AnswerFeedback } from '@/components/learning/AnswerFeedback';
import { MicStatus } from '@/components/learning/MicStatus';
import { MicrophoneButton } from '@/components/learning/MicrophoneButton';
import { SectionComplete } from '@/components/learning/SectionComplete';
import { TextAnswerInput } from '@/components/learning/TextAnswerInput';

describe('MicrophoneButton', () => {
  it('shows the listening label while listening', () => {
    render(<MicrophoneButton status="listening" onClick={() => {}} />);
    expect(
      screen.getByRole('button', { name: /listening/i }),
    ).toBeInTheDocument();
  });

  it('shows the blocked label when permission was denied', () => {
    render(<MicrophoneButton status="permission_denied" onClick={() => {}} />);
    expect(
      screen.getByRole('button', { name: /microphone access is blocked/i }),
    ).toBeInTheDocument();
  });

  it('shows the unsupported label in an unsupported browser', () => {
    render(<MicrophoneButton status="unsupported" onClick={() => {}} />);
    expect(
      screen.getByRole('button', { name: /not supported/i }),
    ).toBeInTheDocument();
  });

  it('is disabled when speech is unsupported', () => {
    render(<MicrophoneButton status="unsupported" onClick={() => {}} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('is disabled while the answer is being checked', () => {
    render(<MicrophoneButton status="processing" onClick={() => {}} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('calls onClick when pressed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<MicrophoneButton status="idle" onClick={onClick} />);

    await user.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows the interim transcript while listening', () => {
    render(
      <MicrophoneButton
        status="listening"
        onClick={() => {}}
        interimTranscript="Wass"
      />,
    );
    expect(screen.getByText(/Wass/)).toBeInTheDocument();
  });

  it('offers a pause when the microphone is held open', () => {
    render(
      <MicrophoneButton status="idle" onClick={() => {}} isHolding />,
    );
    expect(
      screen.getByRole('button', { name: /pause the microphone/i }),
    ).toBeInTheDocument();
  });

  it('offers a pause while listening with the microphone held open', () => {
    render(
      <MicrophoneButton status="listening" onClick={() => {}} isHolding />,
    );
    expect(
      screen.getByRole('button', { name: /pause the microphone/i }),
    ).toBeInTheDocument();
  });

  it('shows the microphone symbol even while the microphone is held open', () => {
    const { container } = render(
      <MicrophoneButton status="listening" onClick={() => {}} isHolding />,
    );

    // The learner taps the microphone to start or stop it, so the symbol
    // must not switch to a pause symbol.
    expect(container.querySelector('.lucide-pause')).toBeNull();
    expect(container.querySelector('.lucide-mic')).not.toBeNull();
  });

  it('offers a reveal button beside the microphone', () => {
    render(
      <MicrophoneButton
        status="idle"
        onClick={() => {}}
        onReveal={() => {}}
      />,
    );
    expect(
      screen.getByRole('button', { name: /show the answer/i }),
    ).toBeInTheDocument();
  });

  it('reveals the answer when the reveal button is pressed', async () => {
    const user = userEvent.setup();
    const onReveal = vi.fn();
    render(
      <MicrophoneButton
        status="idle"
        onClick={() => {}}
        onReveal={onReveal}
      />,
    );

    await user.click(screen.getByRole('button', { name: /show the answer/i }));
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('disables the reveal button while the answer is being checked', () => {
    render(
      <MicrophoneButton
        status="idle"
        onClick={() => {}}
        onReveal={() => {}}
        revealDisabled
      />,
    );
    expect(
      screen.getByRole('button', { name: /show the answer/i }),
    ).toBeDisabled();
  });

  it('shows no reveal button when there is nothing to reveal', () => {
    render(<MicrophoneButton status="idle" onClick={() => {}} />);
    expect(
      screen.queryByRole('button', { name: /show the answer/i }),
    ).not.toBeInTheDocument();
  });
});

describe('MicStatus', () => {
  it('announces the status in a live region', () => {
    render(<MicStatus status="listening" />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Listening');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('explains a blocked microphone', () => {
    render(<MicStatus status="permission_denied" />);
    expect(screen.getByRole('status')).toHaveTextContent(/blocked/i);
  });

  it('tells the learner how to stop the held microphone', () => {
    render(<MicStatus status="listening" isHolding />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/pause/i);
  });
});

describe('SectionComplete', () => {
  it('confirms that the section is finished', () => {
    render(<SectionComplete total={8} onFinish={() => {}} />);

    expect(screen.getByText(/section complete/i)).toBeInTheDocument();
    expect(screen.getByText(/all 8 words/i)).toBeInTheDocument();
  });

  it('offers the results when the learner is done', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    render(<SectionComplete total={8} onFinish={onFinish} />);

    await user.click(screen.getByRole('button', { name: /see my results/i }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});

describe('TextAnswerInput', () => {
  it('submits the typed answer', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TextAnswerInput onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/type the german word/i), 'Wasser');
    await user.click(screen.getByRole('button', { name: /check/i }));

    expect(onSubmit).toHaveBeenCalledWith('Wasser');
  });

  it('trims the answer before submitting', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TextAnswerInput onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/type the german word/i), '  Wasser  ');
    await user.click(screen.getByRole('button', { name: /check/i }));

    expect(onSubmit).toHaveBeenCalledWith('Wasser');
  });

  it('does not submit an empty answer', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TextAnswerInput onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /check/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('AnswerFeedback', () => {
  const reveal = {
    german: 'Wasser',
    article: 'das' as const,
    pronunciation: 'VA-ser',
    exampleSentence: 'Ich trinke gern Wasser.',
    exampleBangla: 'আমি পানি পান ভালোবাসি।',
  };

  it('shows the correct state', () => {
    render(
      <AnswerFeedback
        verdict="correct"
        reveal={reveal}
        onTryAgain={() => {}}
        onContinue={() => {}}
      />,
    );

    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText('das Wasser')).toBeInTheDocument();
  });

  it('shows the pronunciation guide and the example sentence', () => {
    render(
      <AnswerFeedback
        verdict="incorrect"
        reveal={reveal}
        onTryAgain={() => {}}
        onContinue={() => {}}
      />,
    );

    expect(screen.getByText(/VA-ser/)).toBeInTheDocument();
    expect(screen.getByText('Ich trinke gern Wasser.')).toBeInTheDocument();
    expect(screen.getByText('আমি পানি পান ভালোবাসি।')).toBeInTheDocument();
  });

  it('offers try again and continue', () => {
    render(
      <AnswerFeedback
        verdict="incorrect"
        reveal={reveal}
        onTryAgain={() => {}}
        onContinue={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument();
  });

  it('explains that revealing does not count as mastered', () => {
    render(
      <AnswerFeedback
        verdict="incorrect"
        reveal={reveal}
        onTryAgain={() => {}}
        onContinue={() => {}}
        wasRevealed
      />,
    );

    expect(screen.getByText(/does not count as mastered/i)).toBeInTheDocument();
  });

  it('shows the low confidence message', () => {
    render(
      <AnswerFeedback
        verdict="low_confidence"
        reveal={reveal}
        onTryAgain={() => {}}
        onContinue={() => {}}
      />,
    );

    expect(screen.getByText(/did you mean/i)).toBeInTheDocument();
  });

  it('calls the try again handler', async () => {
    const user = userEvent.setup();
    const onTryAgain = vi.fn();
    render(
      <AnswerFeedback
        verdict="incorrect"
        reveal={reveal}
        onTryAgain={onTryAgain}
        onContinue={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onTryAgain).toHaveBeenCalledTimes(1);
  });
});
