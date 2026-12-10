import type { Metadata } from 'next';

import { AuthForm } from '@/components/auth/AuthForm';

export const metadata: Metadata = {
  title: 'Log in — WortSpiel',
  description: 'Log in to keep your German practice across every device.',
};

/**
 * The default homepage is the sign-in screen. Learners who are already
 * signed in are moved on to the dashboard by the form itself.
 */
export default function HomePage() {
  return <AuthForm mode="login" />;
}
