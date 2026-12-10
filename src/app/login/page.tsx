import type { Metadata } from 'next';

import { AuthForm } from '@/components/auth/AuthForm';

export const metadata: Metadata = {
  title: 'Log in — WortSpiel',
  description: 'Log in to keep your German practice across every device.',
};

/**
 * The sign-in screen.
 */
export default function LoginPage() {
  return <AuthForm mode="login" />;
}
