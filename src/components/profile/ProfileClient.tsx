'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Check,
  Loader2,
  LogOut,
  Mic,
  Moon,
  Sun,
  SunMoon,
  Target,
  User as UserIcon,
} from 'lucide-react';

import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { withAnonymousId } from '@/lib/client/sessionId';
import { TOPICS } from '@/data/vocabulary/topics';

/**
 * The profile of the signed-in learner.
 *
 * Every setting is written to the database, so it follows the learner to any
 * device they sign in from.
 */

/** The learner as the server returns it. */
type Profile = {
  id: string;
  email: string | null;
  name: string;
  image?: string;
  provider: 'email' | 'google' | 'facebook';
  profile: {
    currentLevel: 'A1' | 'A2' | 'B1';
    preferredTopic: string;
    showBanglaHint: boolean;
    voiceEnabled: boolean;
    theme: 'system' | 'light' | 'dark';
    dailyGoal: number;
  };
  createdAt?: string;
};

/**
 * The profile page.
 */
export function ProfileClient() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<'A1' | 'A2' | 'B1'>('A1');
  const [topic, setTopic] = useState('');
  const [showBanglaHint, setShowBanglaHint] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [dailyGoal, setDailyGoal] = useState(20);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  /**
   * Load the stored profile.
   */
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/profile', {
        headers: withAnonymousId(),
      });

      if (response.status === 401) {
        router.replace('/login');
        return;
      }

      if (!response.ok) {
        setError('Could not load your profile.');
        return;
      }

      const data = (await response.json()) as { user: Profile };
      const user = data.user;

      setProfile(user);
      setName(user.name);
      setLevel(user.profile.currentLevel);
      setTopic(user.profile.preferredTopic);
      setShowBanglaHint(user.profile.showBanglaHint);
      setVoiceEnabled(user.profile.voiceEnabled);
      setTheme(user.profile.theme);
      setDailyGoal(user.profile.dailyGoal);
    } catch {
      setError('Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Save the profile to the database.
   */
  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    setSaved(false);

    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: withAnonymousId(),
        body: JSON.stringify({
          name,
          profile: {
            currentLevel: level,
            preferredTopic: topic,
            showBanglaHint,
            voiceEnabled,
            theme,
            dailyGoal,
          },
        }),
      });

      const data = (await response.json()) as { error?: string; user?: Profile };

      if (!response.ok) {
        setError(data.error ?? 'Could not save your profile.');
        return;
      }

      if (data.user) {
        setProfile(data.user);
      }

      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  /**
   * Sign the learner out and go back to the welcome screen.
   */
  async function handleSignOut() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // The cookie is cleared on the next load either way.
    }

    router.replace('/login');
    router.refresh();
  }

  if (loading) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
          <p className="text-muted-foreground">Loading your profile…</p>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-8"
        >
          <header className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight">
              Your profile
            </h1>
            <p className="text-muted-foreground">
              Everything here is saved in the database, so it follows you to
              every device.
            </p>
          </header>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}

          {/* The identity card. */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <UserIcon className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">
                  {profile?.name || 'Your account'}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {profile?.email ?? 'Signed in with a social account'}
                </p>
              </div>
            </div>
          </section>

          <form onSubmit={handleSave} className="space-y-8">
            {/* The name. */}
            <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
              <div>
                <h2 className="text-lg font-bold">Your name</h2>
                <p className="text-sm text-muted-foreground">
                  How the app should greet you.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                />
              </div>
            </section>

            {/* The learning preferences. */}
            <section className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-soft">
              <div>
                <h2 className="text-lg font-bold">Your learning</h2>
                <p className="text-sm text-muted-foreground">
                  Where you are and how you like to practise.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Current level</Label>
                <div className="flex gap-2">
                  {(['A1', 'A2', 'B1'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setLevel(option)}
                      aria-pressed={level === option}
                      className={`h-11 flex-1 rounded-xl border text-sm font-bold transition-colors ${
                        level === option
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card hover:bg-secondary/60'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-topic">Favourite topic</Label>
                <select
                  id="profile-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  className="flex h-11 w-full rounded-xl border border-input bg-background px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <option value="">No preference</option>
                  {TOPICS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile-goal">Words per lesson</Label>
                <div className="flex items-center gap-4">
                  <Input
                    id="profile-goal"
                    type="number"
                    min={5}
                    max={60}
                    step={1}
                    value={dailyGoal}
                    onChange={(event) =>
                      setDailyGoal(
                        Math.min(
                          60,
                          Math.max(5, Number(event.target.value) || 5),
                        ),
                      )
                    }
                    className="w-28"
                  />
                  <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <Target className="size-4" aria-hidden="true" />
                    words in every lesson
                  </span>
                </div>
              </div>
            </section>

            {/* The preferences. */}
            <section className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-soft">
              <div>
                <h2 className="text-lg font-bold">Preferences</h2>
                <p className="text-sm text-muted-foreground">
                  How the lesson screen behaves.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Theme</Label>
                <div className="flex gap-2">
                  {(
                    [
                      { value: 'system', label: 'System', Icon: SunMoon },
                      { value: 'light', label: 'Light', Icon: Sun },
                      { value: 'dark', label: 'Dark', Icon: Moon },
                    ] as const
                  ).map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      aria-pressed={theme === value}
                      className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                        theme === value
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card hover:bg-secondary/60'
                      }`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                id="profile-bangla"
                label="Show the Bangla hint"
                description="Show the Bangla prompt before every word."
                checked={showBanglaHint}
                onChange={setShowBanglaHint}
              />

              <ToggleRow
                id="profile-voice"
                label="Microphone"
                description="Let the browser listen while you answer."
                checked={voiceEnabled}
                onChange={setVoiceEnabled}
                Icon={Mic}
              />
            </section>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={saving}>
                {saving ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                {saved ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : null}
                {saved ? 'Saved' : 'Save changes'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void handleSignOut()}
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </form>
        </motion.div>
      </main>
    </AppShell>
  );
}

/**
 * One switch on the profile page.
 */
function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
  Icon,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  Icon?: typeof Mic;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
        <div>
          <Label htmlFor={id}>{label}</Label>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-primary' : 'bg-secondary'
        }`}
      >
        <span
          className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
