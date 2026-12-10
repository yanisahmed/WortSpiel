'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { GraduationCap, LayoutGrid, RotateCcw, Sparkles } from 'lucide-react';

import { ThemeToggle } from '@/components/theme-toggle';
import { UserMenu } from '@/components/auth/UserMenu';
import { cn } from '@/lib/utils';

/** The entries of the top navigation. */
const NAV_ITEMS = [
  { href: '/dashboard', label: 'Learn', icon: LayoutGrid },
  { href: '/review', label: 'Review', icon: RotateCcw },
];

/**
 * The brand header of the application.
 *
 * The navy bar carries the logo, the navigation and the theme toggle. It is
 * shown on every screen except the lesson, which is a focused, full-screen
 * experience of its own.
 */
export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 bg-brand shadow-soft">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-white/15 backdrop-blur">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-extrabold tracking-tight">WortSpiel</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-0.5 sm:ml-6 sm:gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold transition-colors sm:px-3',
                  isActive
                    ? 'text-white'
                    : 'text-white/70 hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">{item.label}</span>
                {isActive ? (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 -z-10 rounded-xl bg-white/15"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/review"
            className="hidden items-center gap-2 rounded-xl border border-white/20 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:flex"
          >
            <GraduationCap className="size-4" aria-hidden="true" />
            Practice
          </Link>
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

/**
 * The footer of the application.
 */
export function AppFooter() {
  return (
    <footer className="border-t border-border bg-card/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          WortSpiel — learn German by speaking it. Built for Bangla-speaking
          learners.
        </p>
        <p className="text-xs">
          Your voice is never recorded or stored.
        </p>
      </div>
    </footer>
  );
}
