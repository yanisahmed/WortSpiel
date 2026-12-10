import type { Metadata } from 'next';

import { WelcomeScreen } from '@/components/learning/WelcomeScreen';

export const metadata: Metadata = {
  title: 'WortSpiel — learn German by speaking it',
  description:
    'Practise German out loud with instant feedback, built for Bangla-speaking learners.',
};

/**
 * The introduction to the app for a learner who has not signed in yet.
 *
 * The homepage itself is the sign-in screen, so this page keeps the
 * introduction and the privacy notes one click away.
 */
export default function WelcomePage() {
  return <WelcomeScreen />;
}
