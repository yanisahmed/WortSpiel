'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Camera,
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
import { ProfileSidebar } from '@/components/profile/ProfileSidebar';
import { ProfileStatsPanel } from '@/components/profile/ProfileStatsPanel';
import { useTheme } from '@/components/theme-provider';
import { withAnonymousId } from '@/lib/client/sessionId';
import { TOPICS } from '@/data/vocabulary/topics';
import type { DashboardStats } from '@/lib/types/progress';
import { cn } from '@/lib/utils';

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
 *
 * The page follows the reference design: a navigation sidebar on the left, the
 * settings in the middle and a panel with the statistics of the learner on the
 * right. On a narrow screen the columns stack.
 */
export function ProfileClient() {
  const router = useRouter();
  const { setPreference } = useTheme();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<'A1' | 'A2' | 'B1'>('A1');
  const [topic, setTopic] = useState('');
  const [showBanglaHint, setShowBanglaHint] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [dailyGoal, setDailyGoal] = useState(20);

  const [stats, setStats] = useState<DashboardStats | null>(null);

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

      // The stored theme is the preference of the learner — apply it.
      setPreference(user.profile.theme);
    } catch {
      setError('Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [router, setPreference]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Load the statistics of the learner for the right-hand panel.
   */
  useEffect(() => {
    let cancelled = false;

    async function loadStats() {
      try {
        const response = await fetch('/api/progress', {
          headers: withAnonymousId(),
        });
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as DashboardStats;
        if (!cancelled) {
          setStats(data);
        }
      } catch {
        // The statistics are optional — the profile still works without them.
      }
    }

    void loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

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
   * Sign the learner out and go back to the login screen.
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

  /**
   * Move the focus to the name field, so the edit button really edits.
   */
  function focusNameField() {
    const field = document.getElementById('profile-name');
    field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    field?.focus();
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
      <main className="mx-auto w-full max-w-[100rem] px-4 py-6 sm:px-6 lg:py-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          {/* The navigation of the profile page. */}
          <ProfileSidebar onSignOut={() => void handleSignOut()} />

          {/* The settings of the learner. */}
          <div className="min-w-0 flex-1 lg:max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-6"
            >
              {/* The title of the page. */}
              <header className="space-y-1.5">
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Your profile
                </h1>
                <p className="text-sm text-muted-foreground">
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

              {/* The identity card with the avatar of the design. */}
              <section className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                  <span className="relative shrink-0">
                    <span className="grid size-24 place-items-center overflow-hidden rounded-full bg-primary/10 text-primary ring-4 ring-background">
                      {profile?.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={profile.image}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        <UserIcon className="size-11" aria-hidden="true" />
                      )}
                    </span>

                    {/* The camera badge of the design. */}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 grid size-9 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground"
                    >
                      <Camera className="size-4" />
                    </span>
                  </span>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <h2 className="truncate text-xl font-extrabold tracking-tight">
                      {profile?.name || 'Your account'}
                    </h2>
                    <p className="truncate text-sm text-muted-foreground">
                      {profile?.email ?? 'Signed in with a social account'}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                        Level {level}
                      </span>
                      {profile?.provider && profile.provider !== 'email' ? (
                        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                          {profile.provider}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* The edit button of the design points at the name field. */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={focusNameField}
                  >
                    Edit profile
                  </Button>
                </div>
              </section>

              <form onSubmit={handleSave} className="space-y-6">
                {/* The name. */}
                <section className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-soft">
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
                <section className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-soft">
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
                          className={cn(
                            'h-11 flex-1 rounded-xl border text-sm font-bold transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                            level === option
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card hover:bg-secondary/60',
                          )}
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
                    <div className="flex flex-wrap items-center gap-3">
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
                        className="w-24"
                      />
                      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Target className="size-4 shrink-0" aria-hidden="true" />
                        words in every lesson
                      </span>
                    </div>
                  </div>
                </section>

                {/* The preferences. */}
                <section
                  id="preferences"
                  className="scroll-mt-24 space-y-5 rounded-3xl border border-border bg-card p-6 shadow-soft"
                >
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
                          onClick={() => {
                            setTheme(value);
                            // Apply the theme right away; it is saved with the
                            // rest of the profile.
                            setPreference(value);
                          }}
                          aria-pressed={theme === value}
                          className={cn(
                            'flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                            theme === value
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card hover:bg-secondary/60',
                          )}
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

                  {/* On a wide screen the sign-out lives in the sidebar. */}
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => void handleSignOut()}
                    className="lg:hidden"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Sign out
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>

          {/* The statistics of the learner. */}
          <div className="w-full lg:w-80 lg:shrink-0">
            <ProfileStatsPanel
              stats={stats}
              name={profile?.name ?? ''}
              level={level}
            />
          </div>
        </div>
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
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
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
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          checked ? 'bg-primary' : 'bg-secondary',
        )}
      >
        <span
          className={cn(
            'absolute top-1 size-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1',
          )}
        />
      </button>
    </div>
  );
}
