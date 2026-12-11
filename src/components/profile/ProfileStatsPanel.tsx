'use client';

import { motion } from 'motion/react';
import {
  BookOpen,
  Flame,
  RotateCcw,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

import type { DashboardStats } from '@/lib/types/progress';

/**
 * The statistics panel of the profile page.
 *
 * It shows a small illustration of the Brandenburg Gate with a German flag and
 * a speech bubble, a greeting for the learner and the four numbers that come
 * from the progress API.
 */

/** One number of the panel. */
function PanelStat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-soft">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <p className="text-lg font-extrabold leading-tight tabular-nums">
          {value}
        </p>
      </div>
    </div>
  );
}

/**
 * The illustration of the statistics panel.
 *
 * The gate and the flag are drawn with plain shapes so the panel needs no
 * image asset and stays crisp on every screen.
 */
function GateIllustration() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[16rem]"
    >
      <svg
        viewBox="0 0 280 200"
        className="h-auto w-full"
        focusable="false"
      >
        {/* The columns of the gate. */}
        <rect x="26" y="70" width="15" height="80" rx="3" fill="hsl(234 30% 42%)" />
        <rect x="171" y="70" width="15" height="80" rx="3" fill="hsl(234 30% 42%)" />
        <rect x="60" y="78" width="13" height="72" rx="3" fill="hsl(234 24% 52%)" />
        <rect x="139" y="78" width="13" height="72" rx="3" fill="hsl(234 24% 52%)" />

        {/* The entablature and the stepped base. */}
        <rect x="10" y="56" width="192" height="15" rx="4" fill="hsl(234 32% 34%)" />
        <rect x="18" y="46" width="176" height="12" rx="3" fill="hsl(234 38% 28%)" />
        <rect x="6" y="150" width="200" height="11" rx="4" fill="hsl(234 24% 46%)" />
        <rect x="0" y="161" width="212" height="10" rx="4" fill="hsl(234 20% 56%)" />

        {/* The quadriga above the gate. */}
        <circle cx="106" cy="38" r="7" fill="hsl(234 38% 28%)" />
        <path
          d="M90 46c4-6 28-6 32 0"
          fill="none"
          stroke="hsl(234 38% 28%)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* The German flag on a pole, standing beside the gate. */}
        <rect x="218" y="52" width="3" height="110" rx="1.5" fill="hsl(234 20% 40%)" />
        <rect x="221" y="56" width="30" height="10" fill="hsl(0 0% 0%)" />
        <rect x="221" y="66" width="30" height="10" fill="hsl(0 84% 45%)" />
        <rect x="221" y="76" width="30" height="10" fill="hsl(45 100% 50%)" />
      </svg>

      {/* The speech bubble of the illustration. */}
      <div className="absolute -left-2 top-4 rounded-2xl rounded-bl-sm bg-primary px-3.5 py-2 text-sm font-extrabold text-primary-foreground shadow-lifted">
        Hallo!
      </div>
    </div>
  );
}

/**
 * The right-hand panel of the profile page.
 */
export function ProfileStatsPanel({
  stats,
  name,
  level,
}: {
  /** The live statistics from the progress API, or null while loading. */
  stats: DashboardStats | null;
  /** The name of the learner, used in the greeting. */
  name: string;
  /** The level the learner is working on. */
  level: string;
}) {
  // A learner without a name is greeted in a way that still reads well.
  const firstName = name.trim().split(/\s+/)[0] ?? '';
  const greeting = firstName
    ? `Guten Tag, ${firstName}!`
    : 'Guten Tag!';

  const items: { icon: LucideIcon; label: string; value: string | number }[] = [
    {
      icon: Target,
      label: 'Words practised',
      value: stats?.wordsPracticed ?? 0,
    },
    {
      icon: TrendingUp,
      label: 'Accuracy',
      value: stats ? `${Math.round(stats.accuracy * 100)}%` : '—',
    },
    {
      icon: Flame,
      label: 'Day streak',
      value: stats?.sessionStreak ?? 0,
    },
    {
      icon: RotateCcw,
      label: 'Words to review',
      value: stats?.wordsToReview ?? 0,
    },
  ];

  return (
    <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
      <div className="rounded-3xl border border-border bg-gradient-to-b from-secondary/50 to-card p-6 shadow-soft">
        <GateIllustration />

        <div className="mt-4 text-center">
          <h2 className="text-lg font-extrabold tracking-tight">{greeting}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep going — you are on level {level}.
          </p>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground">
          <BookOpen className="size-3.5" aria-hidden="true" />
          {stats ? `${stats.sessionsCompleted} lessons finished` : 'Loading your progress…'}
        </div>
      </div>

      <section aria-label="Your statistics" className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Your statistics
        </h2>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {items.map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.05 }}
            >
              <PanelStat icon={item.icon} label={item.label} value={item.value} />
            </motion.div>
          ))}
        </div>
      </section>

      {/* A quiet hint about what the numbers mean. */}
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        The numbers come from your own lessons. Words you answer incorrectly come
        back for review until you say them right.
      </p>
    </aside>
  );
}
