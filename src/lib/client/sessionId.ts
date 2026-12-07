'use client';

import {
  ANONYMOUS_ID_HEADER,
  ANONYMOUS_ID_STORAGE_KEY,
} from '@/lib/client/anonymousId';

/**
 * The anonymous learner identity used by the MVP.
 *
 * A random UUID is generated in the browser and kept in localStorage. It is a
 * device-local identifier, not authentication — the database schema already
 * carries an optional `userId` so a real sign-in can be added later.
 */

const STORAGE_KEY = ANONYMOUS_ID_STORAGE_KEY;

export { ANONYMOUS_ID_HEADER };

/**
 * Read the anonymous id, creating one on first use.
 */
export function getAnonymousId(): string {
  if (typeof window === 'undefined') {
    return '';
  }

  const existing = window.localStorage.getItem(STORAGE_KEY);
  if (existing) {
    return existing;
  }

  const created = createAnonymousId();
  window.localStorage.setItem(STORAGE_KEY, created);
  return created;
}

/**
 * Generate a fresh random id.
 */
export function createAnonymousId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  // Fallback for environments without the Web Crypto API.
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Clear the stored identity and all local progress.
 */
export function clearAnonymousId(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.removeItem(STORAGE_KEY);
}

/**
 * Build the request headers carrying the anonymous identity.
 */
export function withAnonymousId(extra?: Record<string, string>): Record<string, string> {
  const id = getAnonymousId();
  return {
    'Content-Type': 'application/json',
    ...(id ? { [ANONYMOUS_ID_HEADER]: id } : {}),
    ...extra,
  };
}
