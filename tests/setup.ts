import '@testing-library/jest-dom/vitest';

/**
 * Point the application modules at the test database.
 *
 * The value is set before any module reads `process.env.MONGODB_URI`, so the
 * data layer connects to the test database instead of the development one.
 */
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/wortspiel_test';
