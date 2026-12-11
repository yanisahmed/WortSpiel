'use client';

import { motion } from 'motion/react';
import { BookOpen, Mic, Sparkles } from 'lucide-react';

import { TOTAL_VOCABULARY_COUNT } from '@/data/vocabulary/index';

/**
 * The illustrated brand panel of the sign-in screen.
 *
 * It carries the promise of the product next to the form, so a learner sees
 * what they are signing in for. The illustration is drawn with the same
 * brand palette as the rest of the application.
 */
export function AuthBrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-brand-gradient lg:flex lg:flex-col lg:justify-between lg:p-12">
      {/* The soft light shapes behind the illustration. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-1/4 size-80 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-10 size-72 rounded-full bg-white/10 blur-3xl"
      />

      <div className="relative">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur">
            <Sparkles className="size-6" aria-hidden="true" />
          </span>
          <span className="text-2xl font-extrabold tracking-tight">
            WortSpiel
          </span>
        </div>

        <h2 className="mt-14 max-w-md text-balance text-4xl font-extrabold leading-[1.1] tracking-tight">
          Learn German
          <span className="block">
            the <span className="text-sky-300">Fun</span> Way!
          </span>
        </h2>

        <p className="mt-6 max-w-md text-pretty text-lg text-white/75">
          Practice words, improve your skills, and speak with confidence.
        </p>
      </div>

      {/* The level stack: the three stages the learner works through. */}
      <div className="relative mt-12">
        <div className="flex items-end gap-3">
          {[
            { level: 'A1', tone: 'bg-sky-400', order: 'order-1' },
            { level: 'A2', tone: 'bg-rose-400', order: 'order-2' },
            { level: 'B1', tone: 'bg-amber-400', order: 'order-3' },
          ].map((item, index) => (
            <motion.div
              key={item.level}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 + index * 0.08 }}
              className={`${item.order} flex h-16 w-28 items-center justify-center rounded-2xl ${item.tone} text-xl font-extrabold text-white shadow-lifted`}
            >
              {item.level}
            </motion.div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur">
            <Mic className="size-4" aria-hidden="true" />
            Speak out loud
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur">
            <BookOpen className="size-4" aria-hidden="true" />
            {TOTAL_VOCABULARY_COUNT} words, A1 to B1
          </span>
        </div>
      </div>
    </div>
  );
}
