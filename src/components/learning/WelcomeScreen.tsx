'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Mic, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';

import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { getAnonymousId } from '@/lib/client/sessionId';

/**
 * Welcome screen.
 *
 * Explains why the microphone is needed before the learner ever meets a
 * permission prompt.
 */
export function WelcomeScreen() {
  const [hasProgress, setHasProgress] = useState(false);

  useEffect(() => {
    // An identity already exists, so this learner has been here before.
    setHasProgress(Boolean(getAnonymousId()));
  }, []);

  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <header className="flex items-center justify-between p-4">
        <span className="flex items-center gap-2 text-sm font-bold tracking-tight">
          <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          WortSpiel
        </span>
        <ThemeToggle />
      </header>

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-4"
        >
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">
            জার্মান শিখুন — বলে শিখুন
          </p>
          <h1 className="text-balance text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Speak German.
            <span className="block text-primary">Learn German.</span>
          </h1>
          <p className="max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">
            বাংলাভাষী শিক্ষার্থীদের জন্য জার্মান শব্দচর্চা। প্রতিটি শব্দ
            দেখুন, বলুন, এবং তৎক্ষণাৎ ফিডব্যাক পান — বাংলা থেকে জার্মানে।
          </p>
        </motion.div>

        <motion.ul
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="grid gap-3 sm:grid-cols-3"
        >
          <FeatureCard
            icon={<Mic className="size-5" aria-hidden="true" />}
            title="বলে অনুশীলন"
            body="Speak the German word out loud — that is where real learning happens."
          />
          <FeatureCard
            icon={<Volume2 className="size-5" aria-hidden="true" />}
            title="উচ্চারণ শোনা"
            body="Hear native-style German pronunciation and a pronunciation guide."
          />
          <FeatureCard
            icon={<ShieldCheck className="size-5" aria-hidden="true" />}
            title="গোপনীয়তা"
            body="Your voice is never recorded or stored by WortSpiel."
          />
        </motion.ul>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard">
              {hasProgress ? 'Continue learning' : 'Start learning'}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The microphone opens when a lesson starts — tap it any time to
            pause. Text practice is always available as an alternative.
          </p>
        </motion.div>
      </div>
    </main>
  );
}

/** One feature bullet on the welcome screen. */
function FeatureCard({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <li className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <span className="mb-3 grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
        {icon}
      </span>
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </li>
  );
}
