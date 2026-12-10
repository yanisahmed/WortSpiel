import mongoose from 'mongoose';

/**
 * Database helpers for the integration tests.
 *
 * The tests use a local MongoDB instance when one is reachable, because the
 * `mongodb-memory-server` package has to download a ~600 MB binary on first
 * use. Set `TEST_MONGODB_URI` to point the tests at a specific database.
 *
 * Every test file gets its own database, named by the file that asks for it.
 * The files run in parallel, and they clear the database between the tests —
 * sharing one database would let one file delete the fixtures of another.
 */

const DEFAULT_TEST_URI = 'mongodb://127.0.0.1:27017/wortspiel_test';

/** The URI the tests connect to. */
export const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ?? DEFAULT_TEST_URI;

/**
 * Build the URI of the database a test file works in.
 *
 * The name is appended to the database of the base URI, so the host, the
 * credentials and the options stay the same.
 */
export function databaseUriFor(name: string): string {
  const base = TEST_MONGODB_URI;

  // `URL` only understands http, so the scheme is swapped for the parsing
  // and put back afterwards.
  const isSrv = base.startsWith('mongodb+srv://');
  const scheme = isSrv ? 'mongodb+srv' : 'mongodb';
  const parsed = new URL(base.replace(/^mongodb(\+srv)?:\/\//, 'http://'));

  return `${scheme}://${parsed.host}/${name}${parsed.search}`;
}

/**
 * Connect Mongoose to the database of one test file.
 *
 * The database is created on the first call and reused afterwards, so the
 * indexes are only built once.
 */
export async function startDatabase(name: string): Promise<void> {
  await mongoose.connect(databaseUriFor(name), {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5_000,
  });

  // The test database is reused between runs, so an index that changed its
  // options would keep the old definition. `syncIndexes` drops the indexes
  // that are no longer declared and recreates the ones that are, so the
  // database always matches the schemas in `src/lib/db/models`.
  await mongoose.syncIndexes();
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
