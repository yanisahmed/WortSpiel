import type { Metadata } from 'next';

import { ProfileClient } from '@/components/profile/ProfileClient';

export const metadata: Metadata = {
  title: 'Your profile — WortSpiel',
  description: 'Your level, your topics and your preferences — saved in the database.',
};

/**
 * The profile of the signed-in learner.
 */
export default function ProfilePage() {
  return <ProfileClient />;
}
