import type { Metadata } from 'next';

import { AuthForm } from '@/components/auth/AuthForm';

export const metadata: Metadata = {
  title: 'Create an account — WortSpiel',
  description: 'Create an account to keep your German practice across every device.',
};

/**
 * The sign-up screen.
 */
export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
