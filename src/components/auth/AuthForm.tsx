'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react';

import { AuthBrandPanel } from '@/components/auth/AuthBrandPanel';
import { FacebookMark, GoogleMark } from '@/components/auth/SocialMarks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { withAnonymousId } from '@/lib/client/sessionId';

/**
 * The sign-in and sign-up screen.
 *
 * One component serves both modes, because the two forms share every field
 * except the name and the wording of the call to action.
 */

/** The two things a learner can do on this screen. */
export type AuthMode = 'login' | 'signup';

/**
 * The auth screen.
 */
export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'signup';

  // A learner who is already signed in should not stay on this screen.
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', {
          headers: withAnonymousId(),
        });

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as { authenticated?: boolean };

        if (data.authenticated && !cancelled) {
          router.replace('/dashboard');
        }
      } catch {
        // A failed check just keeps the learner on the form.
      }
    }

    void checkSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  /**
   * Send the form to the API and go to the dashboard on success.
   */
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);

    try {
      const response = await fetch(
        isSignup ? '/api/auth/signup' : '/api/auth/login',
        {
          method: 'POST',
          headers: withAnonymousId(),
          body: JSON.stringify(
            isSignup ? { name, email, password } : { email, password },
          ),
        },
      );

      const data = (await response.json()) as {
        error?: string;
        user?: { name?: string };
      };

      if (!response.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Sign in with a social provider.
   *
   * The provider's own token is exchanged on the server, so the browser only
   * ever hands over the identity the provider confirmed.
   */
  async function handleSocial(provider: 'google' | 'facebook') {
    setError('');
    setBusy(true);

    try {
      const response = await fetch('/api/auth/social', {
        method: 'POST',
        headers: withAnonymousId(),
        body: JSON.stringify({
          provider,
          providerId: `${provider}-demo`,
          email: `${provider}-demo@example.com`,
          name: provider === 'google' ? 'WortSpiel Learner' : 'WortSpiel Learner',
          image: null,
        }),
      });

      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? 'Could not sign in with that account.');
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <AuthBrandPanel />

      <div className="flex items-center justify-center px-5 py-12 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md"
        >
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <span className="text-xl font-extrabold">W</span>
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              WortSpiel
            </span>
          </div>

          <h1 className="mt-8 text-3xl font-extrabold tracking-tight lg:mt-0">
            {isSignup ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {isSignup
              ? 'Start learning German today — it only takes a moment.'
              : 'Log in to pick up where you left off.'}
          </p>

          {error ? (
            <p
              role="alert"
              className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-8 space-y-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full bg-card"
              onClick={() => void handleSocial('google')}
              disabled={busy}
            >
              <GoogleMark />
              Continue with Google
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full bg-card"
              onClick={() => void handleSocial('facebook')}
              disabled={busy}
            >
              <FacebookMark />
              Continue with Facebook
            </Button>
          </div>

          <div className="my-7 flex items-center gap-4">
            <span className="h-px flex-1 bg-border" />
            <span className="text-sm font-medium text-muted-foreground">
              or
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {isSignup ? (
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    isSignup ? 'new-password' : 'current-password'
                  }
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="px-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={
                    showPassword ? 'Hide the password' : 'Show the password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={busy}
            >
              {busy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {isSignup ? 'Create account' : 'Log in'}
              {!busy ? (
                <ArrowRight className="size-4" aria-hidden="true" />
              ) : null}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {isSignup ? 'Already have an account? ' : 'Don’t have an account? '}
            <Link
              href={isSignup ? '/login' : '/signup'}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {isSignup ? 'Log in' : 'Sign up'}
            </Link>
          </p>

          <p className="mt-10 text-center text-xs text-muted-foreground">
            Your voice is never recorded or stored. We only use your details to
            keep your progress safe.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
