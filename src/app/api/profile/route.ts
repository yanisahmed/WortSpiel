import { NextResponse } from 'next/server';
import { z } from 'zod';

import { readIdentity, toPublicUser } from '@/lib/auth/identity';
import { connectToDatabase } from '@/lib/db/connect';
import { User } from '@/lib/db/models/User';

export const runtime = 'nodejs';

const profileSchema = z.object({
  name: z.string().max(80).optional(),
  image: z.string().max(500).nullish(),
  profile: z
    .object({
      currentLevel: z.enum(['A1', 'A2', 'B1']).optional(),
      preferredTopic: z.string().max(80).optional(),
      showBanglaHint: z.boolean().optional(),
      voiceEnabled: z.boolean().optional(),
      theme: z.enum(['system', 'light', 'dark']).optional(),
      dailyGoal: z.number().int().min(5).max(60).optional(),
    })
    .optional(),
});

/**
 * Return the stored profile of the signed-in learner.
 */
export async function GET(request: Request) {
  const identity = await readIdentity(request);

  if (!identity.userId) {
    return NextResponse.json(
      { error: 'Please sign in to see your profile.' },
      { status: 401 },
    );
  }

  await connectToDatabase();

  const user = await User.findById(identity.userId).lean();
  if (!user) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  }

  return NextResponse.json({ user: toPublicUser(user) });
}

/**
 * Save the profile of the signed-in learner.
 *
 * Everything the learner changes on the profile page is written to the
 * database, so it follows them to any device they sign in from.
 */
export async function PATCH(request: Request) {
  const identity = await readIdentity(request);

  if (!identity.userId) {
    return NextResponse.json(
      { error: 'Please sign in to save your profile.' },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  await connectToDatabase();

  const { name, image, profile } = parsed.data;

  // Only the fields that were actually sent are written, so a partial update
  // never clears the settings it does not mention.
  const set: Record<string, unknown> = {};
  if (name !== undefined) {
    set.name = name.trim();
  }
  if (profile) {
    for (const [key, value] of Object.entries(profile)) {
      if (value !== undefined) {
        set[`profile.${key}`] = value;
      }
    }
  }

  // A removed image is unset rather than set to undefined, because `$set`
  // with undefined would keep the old value.
  const unset: Record<string, string> = {};
  if (image === null) {
    unset.image = '';
  }

  const user = await User.findByIdAndUpdate(
    identity.userId,
    {
      ...(Object.keys(set).length > 0 ? { $set: set } : {}),
      ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
    },
    { new: true },
  ).lean();

  if (!user) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  }

  return NextResponse.json({ user: toPublicUser(user) });
}
