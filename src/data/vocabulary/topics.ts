import type { Level } from '@/lib/types/vocabulary';

/**
 * The topic taxonomy used across all levels.
 *
 * Keeping the list in one place lets the dashboard render the topic picker
 * and the seed validator agree on the exact set of topics.
 */
export const TOPICS = [
  'Greetings & Introductions',
  'Family & People',
  'Food & Drinks',
  'Home & Everyday Objects',
  'Numbers, Dates & Time',
  'Travel & Transport',
  'Shopping & Money',
  'Health & Body',
  'Education',
  'Work & Career',
  'Technology',
  'Daily Routines',
  'Common Verbs & Adjectives',
] as const;

export type Topic = (typeof TOPICS)[number];

/** Human-readable Bangla label for each topic. */
export const TOPIC_LABELS_BN: Record<Topic, string> = {
  'Greetings & Introductions': 'সম্ভাষণ ও পরিচয়',
  'Family & People': 'পরিবার ও মানুষ',
  'Food & Drinks': 'খাবার ও পানীয়',
  'Home & Everyday Objects': 'বাড়ি ও দৈনন্দিন জিনিস',
  'Numbers, Dates & Time': 'সংখ্যা, তারিখ ও সময়',
  'Travel & Transport': 'ভ্রমণ ও যাতায়াত',
  'Shopping & Money': 'কেনাকাটা ও টাকা',
  'Health & Body': 'স্বাস্থ্য ও শরীর',
  Education: 'শিক্ষা',
  'Work & Career': 'কাজ ও পেশা',
  Technology: 'প্রযুক্তি',
  'Daily Routines': 'দৈনন্দিন রুটিন',
  'Common Verbs & Adjectives': 'সাধারণ ক্রিয়া ও বিশেষণ',
};

/** Level metadata shown on the dashboard and the flashcard header. */
export const LEVEL_META: Record<
  Level,
  { label: string; description: string; order: number }
> = {
  A1: {
    label: 'A1 · Beginner',
    description: 'Everyday words for your first conversations.',
    order: 1,
  },
  A2: {
    label: 'A2 · Elementary',
    description: 'The vocabulary you meet every day.',
    order: 2,
  },
  B1: {
    label: 'B1 · Intermediate',
    description: 'Words for the Goethe-Zertifikat B1 exam.',
    order: 3,
  },
};
