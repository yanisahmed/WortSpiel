'use client';

import type { MicState } from '@/lib/types/api';
import { micStatusMessage } from '@/lib/speech/micMachine';
import { cn } from '@/lib/utils';

/**
 * The textual microphone status.
 *
 * Rendered inside an ARIA live region so screen readers announce state
 * changes such as "Listening…" or "Microphone access is blocked".
 */
export function MicStatus({
  status,
  isHolding = false,
}: {
  status: MicState;
  /**
   * Whether the microphone is being held open between answers.
   *
   * The copy then tells the learner how to stop it.
   */
  isHolding?: boolean;
}) {
  const message = isHolding
    ? micStatusMessage(status, { isHolding: true })
    : micStatusMessage(status);

  return (
    <p
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        'text-center text-sm font-medium',
        status === 'permission_denied' || status === 'unsupported'
          ? 'text-warning'
          : status === 'error'
            ? 'text-destructive'
            : 'text-muted-foreground',
      )}
    >
      {message}
    </p>
  );
}
