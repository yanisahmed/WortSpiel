'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  LogOut,
  RotateCcw,
  Settings,
  Sparkles,
  User as UserIcon,
  type LucideIcon,
} from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * The profile sidebar.
 *
 * On a wide screen the sidebar sits on the left of the profile page and stays
 * in place while the main column scrolls. On a narrow screen it becomes a
 * horizontal strip of links above the content.
 */

/** The entries of the profile navigation. */
const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { href: '/review', label: 'Review', icon: RotateCcw },
  { href: '/profile', label: 'Profile', icon: UserIcon },
  { href: '/profile#preferences', label: 'Settings', icon: Settings },
];

/**
 * The sidebar of the profile page.
 */
export function ProfileSidebar({
  onSignOut,
}: {
  /** Signs the learner out and returns them to the login screen. */
  onSignOut: () => void;
}) {
  const pathname = usePathname();
  const activeAnchor = useActiveAnchor('preferences');

  return (
    <nav
      aria-label="Profile"
      className="flex shrink-0 gap-1 overflow-x-auto lg:sticky lg:top-24 lg:h-fit lg:w-60 lg:flex-col lg:gap-1 lg:overflow-visible lg:pr-6"
    >
      {/* The brand mark of the sidebar. */}
      <div className="hidden items-center gap-2.5 px-3 pb-4 lg:flex">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-brand-foreground">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <span className="text-lg font-extrabold tracking-tight">WortSpiel</span>
      </div>

      <ul className="flex min-w-0 flex-1 items-center gap-1 lg:flex-col lg:items-stretch">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          // The settings entry points at an anchor of the profile page, so it
          // is only active while that section is the one in view.
          const basePath = item.href.split('#')[0] ?? item.href;
          const isAnchor = item.href.includes('#');
          const isActive = isAnchor
            ? isAnchor && activeAnchor === item.href.split('#')[1]
            : item.href === '/profile'
              ? pathname === '/profile' && activeAnchor === null
              : pathname.startsWith(basePath);

          return (
            <li key={item.href} className="shrink-0 lg:w-full">
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* The sign-out action sits at the bottom of the sidebar on a desktop. */}
      <button
        type="button"
        onClick={onSignOut}
        className="hidden items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:flex"
      >
        <LogOut className="size-4 shrink-0" aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </nav>
  );
}

/**
 * Track which anchored section of the page is in view.
 *
 * The sidebar marks one entry as the current one, so the anchor entry only
 * lights up while its section is really on screen.
 */
function useActiveAnchor(id: string): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const section = document.getElementById(id);
    if (!section) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, [id]);

  return active;
}
