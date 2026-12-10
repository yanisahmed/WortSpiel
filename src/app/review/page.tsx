import { Suspense } from 'react';

import { ReviewStarter } from '@/components/learning/ReviewStarter';

export const dynamic = 'force-dynamic';

/**
 * The mistake review mode.
 */
export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-[60vh] place-items-center px-5">
          <p className="text-center text-sm text-muted-foreground">
            Loading your words…
          </p>
        </main>
      }
    >
      <ReviewStarter />
    </Suspense>
  );
}
