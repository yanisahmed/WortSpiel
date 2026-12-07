import mongoose from 'mongoose';

/**
 * Database helpers for the integration tests.
 *
 * The tests use a local MongoDB instance when one is reachable, because the
 * `mongodb-memory-server` package has to download a ~600 MB binary on first
 * use. Set `TEST_MONGODB_URI` to point the tests at a specific database.
 */

const DEFAULT_TEST_URI = 'mongodb://127.0.0.1:27017/wortspiel_test';

/** The URI the tests connect to. */
export const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ?? DEFAULT_TEST_URI;

/** Connect Mongoose to the test database. */
export async function startDatabase(): Promise<void> {
  await mongoose.connect(TEST_MONGODB_URI, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5_000,
  });
}

/** Disconnect from the test database. */
export async function stopDatabase(): Promise<void> {
  await mongoose.disconnect();
}

/** Remove every document from every collection. */
export async function clearDatabase(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
}
