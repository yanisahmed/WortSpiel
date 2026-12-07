'use client';

import { motion } from 'motion/react';
import { CheckCircle2, PartyPopper } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** Props for the end-of-section panel. */
export type SectionCompleteProps = {
  /** How many words the section contained. */
  total: number;
  /** Called when the learner wants to leave the section. */
  onFinish: () => void;
  /** Called when the learner wants to practise the section again. */
  onReview?: () => void;
};

/**
 * The panel shown once the learner has answered the last card of a section.
 *
 * Without it the learner lands on an empty practice panel with no hint that
 * the section is over, which reads as a bug rather than a finish.
 */
export function SectionComplete({
  total,
  onFinish,
  onReview,
}: SectionCompleteProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      role="status"
      aria-live="polite"
      className="w-full space-y-4 rounded-2xl border border-success/40 bg-success/10 p-6"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-success/15 text-success">
          <PartyPopper className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="text-lg font-extrabold">Section complete</p>
          <p className="text-sm text-muted-foreground">
            You practised all {total} words in this section.
          </p>
        </div>
      </div>

      <Card className="flex items-center gap-2 p-3 text-sm">
        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
        <span>Your results and the words to review are on the summary page.</span>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row">
        {onReview ? (
          <Button variant="outline" className="flex-1" onClick={onReview}>
            Practise again
          </Button>
        ) : null}
        <Button className="flex-1" onClick={onFinish}>
          See my results
        </Button>
      </div>
    </motion.div>
  );
}
