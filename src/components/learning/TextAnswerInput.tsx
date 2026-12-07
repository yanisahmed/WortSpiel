'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Props for the text answer fallback. */
export type TextAnswerInputProps = {
  onSubmit: (answer: string) => void;
  disabled?: boolean;
  /** Whether the text field is the primary interaction. */
  isPrimary?: boolean;
};

/**
 * The text fallback for practising without a microphone.
 *
 * It is always available — never hidden — so the learner is never blocked.
 */
export function TextAnswerInput({
  onSubmit,
  disabled = false,
  isPrimary = false,
}: TextAnswerInputProps) {
  const [value, setValue] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = value.trim();
    if (!answer) {
      return;
    }
    onSubmit(answer);
    setValue('');
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-2">
      <Label
        htmlFor="text-answer"
        className={isPrimary ? 'text-base font-semibold' : undefined}
      >
        {isPrimary
          ? 'Type the German word'
          : 'Or type the German word instead'}
      </Label>
      <div className="flex gap-2">
        <Input
          id="text-answer"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="z. B. Wasser"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          aria-label="Type the German word"
        />
        <Button type="submit" disabled={disabled || !value.trim()}>
          <Send aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Check</span>
        </Button>
      </div>
    </form>
  );
}
