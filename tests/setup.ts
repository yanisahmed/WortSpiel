import '@testing-library/jest-dom/vitest';

/**
 * jsdom does not implement `matchMedia`, but the theme provider reads the
 * preferred colour scheme on mount. The stub keeps component tests that
 * render the theme toggle working.
 */
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

/**
 * Point the application modules at the test database.
 *
 * The value is set before any module reads `process.env.MONGODB_URI`, so the
 * data layer connects to the test database instead of the development one.
 */
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/wortspiel_test';
