import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` throws outside a React Server Component. In tests the
      // server modules are imported directly, so the guard is replaced with a
      // no-op that keeps the same import semantics.
      'server-only': fileURLToPath(
        new URL('./tests/stubs/server-only.ts', import.meta.url),
      ),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // Files ending in `.dom.test.*` need a DOM; everything else runs in
    // plain Node, which keeps the server-side tests fast.
    environmentMatchGlobs: [
      ['tests/**/*.dom.test.tsx', 'jsdom'],
      ['tests/**/*.dom.test.ts', 'jsdom'],
    ],
    // The in-memory MongoDB server downloads a binary on first use, so the
    // setup hook needs more than the default 10 seconds.
    hookTimeout: 300_000,
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/lib/validation/**',
        'src/lib/speech/**',
        'src/lib/session/**',
        'src/lib/progress/**',
      ],
      thresholds: {
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 80,
      },
    },
  },
});
