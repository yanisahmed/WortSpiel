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
export function MicStatus({ status }: { status: MicState }) {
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
      {micStatusMessage(status)}
    </p>
  );
}
