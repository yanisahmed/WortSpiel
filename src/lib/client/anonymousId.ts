/**
 * Shared identifiers for the anonymous learner session.
 *
 * This module is deliberately free of `'use client'` so that both the browser
 * helpers and the server API routes can import the same constants. Exporting
 * them from a Client Component module would turn them into client references,
 * which cannot be read on the server.
 */

/** localStorage key that holds the anonymous id in the browser. */
export const ANONYMOUS_ID_STORAGE_KEY = 'wortspiel:anonymous-id';

/** Header used to send the identity to the API routes. */
export const ANONYMOUS_ID_HEADER = 'x-anonymous-id';
