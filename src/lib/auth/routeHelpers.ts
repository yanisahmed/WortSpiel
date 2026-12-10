import { NextResponse } from 'next/server';

import { readIdentity, toOwnerKey, type OwnerKey } from '@/lib/auth/identity';

/**
 * Read the owner of the current request.
 *
 * A signed-in learner is owned by their user id, an anonymous learner by the
 * anonymous id in the request header.
 */
export async function readOwner(
  request: Request,
): Promise<OwnerKey | null> {
  const identity = await readIdentity(request);
  return toOwnerKey(identity);
}

/**
 * The response sent when the request carries no identity at all.
 */
export function missingIdentityResponse() {
  return NextResponse.json(
    { error: 'Missing learner identity.' },
    { status: 400 },
  );
}

/**
 * The response sent when the request is not signed in.
 */
export function unauthorizedResponse() {
  return NextResponse.json(
    { error: 'Please sign in to continue.' },
    { status: 401 },
  );
}
