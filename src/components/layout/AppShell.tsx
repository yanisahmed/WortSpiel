import { AppFooter, AppHeader } from '@/components/layout/AppHeader';

/**
 * The shell of the browsing screens.
 *
 * The brand header and the footer frame the dashboard, the review page and
 * the welcome screen. The lesson screen is deliberately excluded — it is a
 * focused experience without any navigation.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AppHeader />
      <div className="flex-1">{children}</div>
      <AppFooter />
    </div>
  );
}
