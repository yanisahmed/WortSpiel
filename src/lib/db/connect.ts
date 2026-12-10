import 'server-only';

import mongoose from 'mongoose';

import type { Level } from '@/lib/types/vocabulary';

/**
 * Mongoose connection helper.
 *
 * The connection is cached across hot reloads so the dev server does not
 * open a new pool on every request.
 */
/**
 * Read the connection string lazily.
 *
 * Resolving it on each call keeps the module importable in environments
 * without a configured database (for example the test suite).
 */
function getMongoUri(): string | undefined {
  return process.env.MONGODB_URI;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

const globalForMongoose = globalThis as unknown as {
  mongooseCache?: MongooseCache;
};

const cache: MongooseCache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalForMongoose.mongooseCache = cache;

/**
 * Connect to MongoDB. Throws a descriptive error when the URI is missing so
 * the UI can show an actionable message instead of a generic failure.
 */
export async function connectToDatabase(): Promise<typeof mongoose> {
  // An open connection wins over the configured URI. The test suite opens
  // its own connection to a per-file database, and this keeps the two from
  // fighting over which database the models are bound to.
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const uri = getMongoUri();

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy .env.example to .env.local and add your connection string.',
    );
  }

  if (cache.conn) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 10_000,
      })
      .then((mongooseInstance) => {
        cache.conn = mongooseInstance;
        return mongooseInstance;
      })
      .catch((error) => {
        cache.promise = null;
        throw error;
      });
  }

  return cache.promise;
}

/** Whether a database connection string is configured. */
export function isDatabaseConfigured(): boolean {
  return Boolean(getMongoUri());
}

export { getMongoUri as getMongoDbUri };

/** Shared level enum for the vocabulary schema. */
export const LEVEL_ENUM: Level[] = ['A1', 'A2', 'B1'];
