import { NextResponse } from 'next/server';

import { ANONYMOUS_ID_HEADER } from '@/lib/client/anonymousId';

/**
 * Read the anonymous id from a request.
 *
 * The id is used to claim the progress of a learner who practised before
 * signing up. It is read from the header rather than from the cookie because
 * the header is what the client already sends on every request.
 */
export function readAnonymousId(request: Request): string | null {
  const anonymousId = request.headers.get(ANONYMOUS_ID_HEADER);

  return anonymousId && anonymousId.length > 0 ? anonymousId : null;
}

/**
 * A failure response with a message the interface can show.
 */
export function authError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
