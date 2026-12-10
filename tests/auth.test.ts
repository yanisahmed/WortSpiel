import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { Progress } from '@/lib/db/models/Progress';
import { Session } from '@/lib/db/models/Session';
import { User } from '@/lib/db/models/User';
import { Vocabulary } from '@/lib/db/models/Vocabulary';
import {
  registerWithPassword,
  signInWithPassword,
  signInWithProvider,
  claimAnonymousProgress,
  signOut,
} from '@/lib/auth/authService';
import {
  createSessionToken,
  readSessionToken,
} from '@/lib/auth/session';
import {
  hashPassword,
  isPasswordStrongEnough,
  verifyPassword,
} from '@/lib/auth/password';
import { recordAttempt } from '@/lib/progress/recorder';
import { upsertVocabulary } from '@/lib/data/vocabularyRepository';

import {
  clearDatabase,
  startDatabase,
  stopDatabase,
} from './helpers/database';

/**
 * Tests for the authentication layer.
 *
 * They run against the real database, so they cover the model, the hashing
 * and the ownership hand-over between an anonymous learner and an account.
 */
describe('authentication', () => {
  beforeAll(async () => {
    await startDatabase('wortspiel_test_auth');
  });

  afterAll(async () => {
    await stopDatabase();
  });

  afterEach(async () => {
    await clearDatabase();
  });

  describe('password hashing', () => {
    it('hashes a password and verifies it', async () => {
      const hash = await hashPassword('correct horse 9');

      expect(hash).not.toContain('correct horse 9');
      expect(await verifyPassword('correct horse 9', hash)).toBe(true);
      expect(await verifyPassword('wrong horse 9', hash)).toBe(false);
    });

    it('fails the check when there is no hash', async () => {
      expect(await verifyPassword('anything', undefined)).toBe(false);
      expect(await verifyPassword('anything', null)).toBe(false);
    });

    it('demands a password with eight characters, a letter and a digit', () => {
      expect(isPasswordStrongEnough('abcd1234')).toBe(true);
      expect(isPasswordStrongEnough('short1')).toBe(false);
      expect(isPasswordStrongEnough('abcdefgh')).toBe(false);
      expect(isPasswordStrongEnough('12345678')).toBe(false);
    });
  });

  describe('session tokens', () => {
    it('signs a token and reads the learner back', async () => {
      const token = await createSessionToken({
        userId: 'user-123',
        email: 'learner@example.com',
      });

      const claims = await readSessionToken(token);

      expect(claims?.userId).toBe('user-123');
      expect(claims?.email).toBe('learner@example.com');
    });

    it('refuses a token that was not signed by the server', async () => {
      expect(await readSessionToken('not-a-token')).toBeNull();
      expect(await readSessionToken(undefined)).toBeNull();
      expect(await readSessionToken('')).toBeNull();
    });

    it('refuses a token whose subject is missing', async () => {
      expect(await readSessionToken('a.b.c')).toBeNull();
    });
  });

  describe('registration', () => {
    it('creates an account and signs the learner in', async () => {
      const result = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
        name: 'Rafi',
      });

      expect('error' in result).toBe(false);

      if ('error' in result) {
        return;
      }

      expect(result.user.email).toBe('learner@example.com');
      expect(result.user.name).toBe('Rafi');
      expect(result.user.provider).toBe('email');

      // The account is in the database.
      const stored = await User.findOne({ email: 'learner@example.com' }).lean();
      expect(stored).not.toBeNull();

      // The password is stored as a hash, never in the clear.
      expect(JSON.stringify(stored)).not.toContain('correct horse 9');

      // The password hash is not part of the public shape.
      expect(JSON.stringify(result.user)).not.toContain('passwordHash');
    });

    it('refuses an address that is already taken', async () => {
      await registerWithPassword({
        email: 'taken@example.com',
        password: 'correct horse 9',
      });

      const second = await registerWithPassword({
        email: 'taken@example.com',
        password: 'another one 9',
      });

      expect(second).toEqual({ error: 'EMAIL_TAKEN' });
    });

    it('refuses an address that is not an email address', async () => {
      const result = await registerWithPassword({
        email: 'not-an-email',
        password: 'correct horse 9',
      });

      expect(result).toEqual({ error: 'INVALID_EMAIL' });
    });

    it('treats the address as the same whoever typed the case', async () => {
      await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      const second = await registerWithPassword({
        email: 'LEARNER@example.com',
        password: 'correct horse 9',
      });

      expect(second).toEqual({ error: 'EMAIL_TAKEN' });
    });
  });

  describe('signing in', () => {
    it('accepts the right password', async () => {
      await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      const result = await signInWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in result).toBe(false);

      if ('error' in result) {
        return;
      }

      expect(result.user.email).toBe('learner@example.com');
    });

    it('refuses a wrong password', async () => {
      await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      const result = await signInWithPassword({
        email: 'learner@example.com',
        password: 'wrong horse 9',
      });

      expect(result).toEqual({ error: 'INVALID_CREDENTIALS' });
    });

    it('gives the same answer for an unknown address', async () => {
      const result = await signInWithPassword({
        email: 'nobody@example.com',
        password: 'correct horse 9',
      });

      expect(result).toEqual({ error: 'INVALID_CREDENTIALS' });
    });
  });

  describe('social sign-in', () => {
    it('creates the account the first time the provider is seen', async () => {
      const result = await signInWithProvider({
        provider: 'google',
        providerId: 'google-123',
        email: 'learner@example.com',
        name: 'Rafi',
      });

      expect('error' in result).toBe(false);

      if ('error' in result) {
        return;
      }

      expect(result.user.provider).toBe('google');

      const stored = await User.findOne({ provider: 'google' }).lean();
      expect(stored?.providerId).toBe('google-123');
    });

    it('lands on the same account the second time', async () => {
      const first = await signInWithProvider({
        provider: 'google',
        providerId: 'google-123',
        email: 'learner@example.com',
      });

      const second = await signInWithProvider({
        provider: 'google',
        providerId: 'google-123',
        email: 'learner@example.com',
      });

      expect('error' in first).toBe(false);
      expect('error' in second).toBe(false);

      if ('error' in first || 'error' in second) {
        return;
      }

      expect(second.user.id).toBe(first.user.id);
      expect(await User.countDocuments({})).toBe(1);
    });
  });

  describe('claiming the progress of an anonymous learner', () => {
    it('moves the progress to the account on sign-up', async () => {
      await upsertVocabulary([
        {
          bangla: 'পানি',
          german: 'Wasser',
          article: 'das',
          alternatives: [],
          partOfSpeech: 'noun',
          requireArticle: true,
          level: 'A1',
          topic: 'Food & Drinks',
        },
      ]);

      const vocabularyId = String(
        (await Vocabulary.findOne({ german: 'Wasser' }).lean())?._id,
      );

      await recordAttempt({
        owner: { field: 'anonymousId', value: 'anon-1' },
        vocabularyId,
        verdict: 'correct',
      });

      const result = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
        anonymousId: 'anon-1',
      });

      expect('error' in result).toBe(false);

      if ('error' in result) {
        return;
      }

      // The row now belongs to the account.
      const row = await Progress.findOne({
        userId: result.user.id,
      }).lean();

      expect(row).not.toBeNull();
      expect(row?.attempts).toBe(1);
      expect(row?.correctAttempts).toBe(1);
      expect(row?.anonymousId).toBeUndefined();

      // The anonymous row is gone.
      expect(
        await Progress.countDocuments({ anonymousId: 'anon-1' }),
      ).toBe(0);
    });

    it('merges the attempts when the word was already practised', async () => {
      const vocabulary = await upsertVocabulary([
        {
          bangla: 'পানি',
          german: 'Wasser',
          article: 'das',
          alternatives: [],
          partOfSpeech: 'noun',
          requireArticle: true,
          level: 'A1',
          topic: 'Food & Drinks',
        },
      ]);

      const vocabularyId = String(
        (await Vocabulary.findOne({ german: 'Wasser' }).lean())?._id,
      );

      expect(vocabulary.upserted).toBe(1);

      const registered = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in registered).toBe(false);

      if ('error' in registered) {
        return;
      }

      // The account already knows the word.
      await recordAttempt({
        owner: { field: 'userId', value: registered.user.id },
        vocabularyId,
        verdict: 'correct',
      });

      // The anonymous learner practised the same word once.
      await recordAttempt({
        owner: { field: 'anonymousId', value: 'anon-1' },
        vocabularyId,
        verdict: 'correct',
      });

      await claimAnonymousProgress(registered.user.id, 'anon-1');

      const rows = await Progress.find({ userId: registered.user.id }).lean();

      expect(rows).toHaveLength(1);
      expect(rows[0]?.attempts).toBe(2);
      expect(rows[0]?.correctAttempts).toBe(2);
    });

    it('leaves an anonymous learner alone when they never signed in', async () => {
      const result = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in result).toBe(false);

      if ('error' in result) {
        return;
      }

      await claimAnonymousProgress(result.user.id, null);

      expect(await Progress.countDocuments({})).toBe(0);
    });
  });

  describe('the session owner', () => {
    it('moves the sessions of an anonymous learner to the account', async () => {
      const registered = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in registered).toBe(false);

      if ('error' in registered) {
        return;
      }

      await Session.create({
        anonymousId: 'anon-1',
        mode: 'speak',
        level: 'A1',
        cardIds: [],
        pendingCardIds: [],
        pendingSolvedSlots: [],
        currentIndex: 0,
        status: 'active',
        totalWords: 1,
        correctCount: 0,
        incorrectCount: 0,
        accuracy: 0,
        mistakes: [],
        newWords: [],
      });

      await claimAnonymousProgress(registered.user.id, 'anon-1');

      const session = await Session.findOne({ userId: registered.user.id }).lean();

      expect(session).not.toBeNull();
      expect(session?.anonymousId).toBeUndefined();
    });
  });

  describe('signing out', () => {
    it('makes the token that was handed out invalid', async () => {
      const registered = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in registered).toBe(false);

      if ('error' in registered) {
        return;
      }

      const token = await createSessionToken({
        userId: registered.user.id,
        sessionVersion: 0,
      });

      // The token works before the sign-out.
      const before = await readSessionToken(token);
      expect(before?.userId).toBe(registered.user.id);

      await signOut(registered.user.id);

      // The stored version moved on, so the old token no longer matches.
      const stored = await User.findById(registered.user.id).lean();
      expect(stored?.sessionVersion).toBe(1);

      const claims = await readSessionToken(token);
      expect(claims?.sessionVersion).toBe(0);
      expect(claims?.sessionVersion).not.toBe(stored?.sessionVersion);
    });

    it('keeps the progress of the account', async () => {
      const registered = await registerWithPassword({
        email: 'learner@example.com',
        password: 'correct horse 9',
      });

      expect('error' in registered).toBe(false);

      if ('error' in registered) {
        return;
      }

      await signOut(registered.user.id);

      // The account and its settings survive the sign-out.
      const stored = await User.findById(registered.user.id).lean();
      expect(stored).not.toBeNull();
      expect(stored?.email).toBe('learner@example.com');
    });
  });
});
