import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { User } from '@/lib/db/models/User';
import { registerWithPassword } from '@/lib/auth/authService';
import { toPublicUser } from '@/lib/auth/identity';

import {
  clearDatabase,
  startDatabase,
  stopDatabase,
} from './helpers/database';

/**
 * Tests for the shape of the learner profile.
 *
 * The profile is what the API stores and returns, so the tests cover the
 * defaults and the way a stored document is turned into the public shape.
 */
describe('the learner profile', () => {
  beforeAll(async () => {
    await startDatabase('wortspiel_test_profile');
  });

  afterAll(async () => {
    await stopDatabase();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  it('starts with sensible defaults', async () => {
    const result = await registerWithPassword({
      email: 'learner@example.com',
      password: 'correct horse 9',
    });

    expect('error' in result).toBe(false);

    if ('error' in result) {
      return;
    }

    expect(result.user.profile.currentLevel).toBe('A1');
    expect(result.user.profile.preferredTopic).toBe('');
    expect(result.user.profile.showBanglaHint).toBe(true);
    expect(result.user.profile.voiceEnabled).toBe(true);
    expect(result.user.profile.theme).toBe('system');
    expect(result.user.profile.dailyGoal).toBe(20);
  });

  it('stores the settings in the database', async () => {
    const result = await registerWithPassword({
      email: 'learner@example.com',
      password: 'correct horse 9',
    });

    expect('error' in result).toBe(false);

    if ('error' in result) {
      return;
    }

    await User.updateOne(
      { _id: result.user.id },
      {
        $set: {
          name: 'Rafi',
          'profile.currentLevel': 'B1',
          'profile.preferredTopic': 'Food & Drinks',
          'profile.theme': 'dark',
          'profile.dailyGoal': 30,
        },
      },
    );

    const stored = await User.findById(result.user.id).lean();

    expect(stored?.name).toBe('Rafi');
    expect(stored?.profile?.currentLevel).toBe('B1');
    expect(stored?.profile?.preferredTopic).toBe('Food & Drinks');
    expect(stored?.profile?.theme).toBe('dark');
    expect(stored?.profile?.dailyGoal).toBe(30);
  });

  it('reads the stored settings back', async () => {
    const result = await registerWithPassword({
      email: 'learner@example.com',
      password: 'correct horse 9',
    });

    expect('error' in result).toBe(false);

    if ('error' in result) {
      return;
    }

    await User.updateOne(
      { _id: result.user.id },
      { $set: { 'profile.currentLevel': 'A2', 'profile.voiceEnabled': false } },
    );

    const stored = await User.findById(result.user.id).lean();
    const profile = toPublicUser(stored!);

    expect(profile.profile.currentLevel).toBe('A2');
    expect(profile.profile.voiceEnabled).toBe(false);
  });

  it('never exposes the password hash', async () => {
    const result = await registerWithPassword({
      email: 'learner@example.com',
      password: 'correct horse 9',
    });

    expect('error' in result).toBe(false);

    if ('error' in result) {
      return;
    }

    const stored = await User.findById(result.user.id).lean();

    expect(JSON.stringify(toPublicUser(stored!))).not.toContain('password');
    expect(JSON.stringify(toPublicUser(stored!))).not.toContain('passwordHash');
  });

  it('falls back to the defaults when the settings are missing', () => {
    const profile = toPublicUser({
      _id: 'user-1',
      email: 'learner@example.com',
      name: 'Rafi',
    });

    expect(profile.profile.currentLevel).toBe('A1');
    expect(profile.profile.dailyGoal).toBe(20);
    expect(profile.profile.theme).toBe('system');
    expect(profile.provider).toBe('email');
  });

  it('keeps the level inside the known levels', () => {
    const profile = toPublicUser({
      _id: 'user-1',
      email: 'learner@example.com',
      profile: { currentLevel: 'C9' },
    });

    expect(profile.profile.currentLevel).toBe('A1');
  });
});
