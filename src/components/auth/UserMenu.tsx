'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn, LogOut, User as UserIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { withAnonymousId } from '@/lib/client/sessionId';

/**
 * The learner behind the current session.
 */
type SessionUser = {
  name: string;
  email: string | null;
};

/**
 * The account control in the header.
 *
 * It shows a link to the profile when somebody is signed in, and a link to
 * the sign-in screen when nobody is.
 */
export function UserMenu() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch('/api/auth/me', {
          headers: withAnonymousId(),
        });

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as {
          user?: SessionUser | null;
        };

        if (!cancelled) {
          setUser(data.user ?? null);
        }
      } catch {
        // The header falls back to the signed-out state.
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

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

  // Until the session is known the control is hidden, so the header does not
  // flash a sign-in link at a learner who is already signed in.
  if (!ready) {
    return null;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-2 rounded-xl border border-white/20 px-2.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:px-3.5"
      >
        <LogIn className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Log in</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link
        href="/profile"
        className="flex items-center gap-2 rounded-xl border border-white/20 px-2.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:px-3.5"
      >
        <UserIcon className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">
          {user.name || user.email || 'Profile'}
        </span>
      </Link>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => void handleSignOut()}
        aria-label="Sign out"
        className="text-white hover:bg-white/10 hover:text-white"
      >
        <LogOut className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
