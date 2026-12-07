import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Guard against a server-only constant leaking out of a Client Component
 * module.
 *
 * Next.js turns every export of a `'use client'` module into a client
 * reference. A server route that reads such an export gets a function
 * instead of the value, which fails at request time with:
 *
 *   TypeError: Attempted to call X() from the server but X is on the client.
 *
 * The failure only shows up in a production build, so it is checked here
 * against the source instead.
 */
const API_ROUTE_DIR = join(process.cwd(), 'src', 'app', 'api');

/** Every `.ts` file below the API route directory. */
function collectRouteFiles(directory: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...collectRouteFiles(fullPath));
      continue;
    }
    if (entry === 'route.ts') {
      files.push(fullPath);
    }
  }

  return files;
}

/** The module specifier of an import statement. */
function importSource(source: string, specifier: string): string | null {
  const pattern = new RegExp(
    `import[^'"]*from\\s*['"]${specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`,
  );
  const match = pattern.exec(source);
  return match ? match[0] : null;
}

describe('API route import boundaries', () => {
  const routeFiles = collectRouteFiles(API_ROUTE_DIR);

  it('finds the API route files', () => {
    expect(routeFiles.length).toBeGreaterThan(0);
  });

  it('never imports a constant from a client component module', () => {
    const offenders: string[] = [];

    for (const file of routeFiles) {
      const source = readFileSync(file, 'utf8');
      const match = importSource(source, '@/lib/client/sessionId');
      if (match) {
        offenders.push(`${file}: ${match.trim()}`);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('keeps the shared header constant free of "use client"', () => {
    const source = readFileSync(
      join(process.cwd(), 'src', 'lib', 'client', 'anonymousId.ts'),
      'utf8',
    );

    expect(source).not.toMatch(/^\s*'use client'/m);
    expect(source).toContain('export const ANONYMOUS_ID_HEADER');
  });

  it('keeps the header name identical on both sides', () => {
    const shared = readFileSync(
      join(process.cwd(), 'src', 'lib', 'client', 'anonymousId.ts'),
      'utf8',
    );
    const client = readFileSync(
      join(process.cwd(), 'src', 'lib', 'client', 'sessionId.ts'),
      'utf8',
    );

    const headerPattern = /export const ANONYMOUS_ID_HEADER = '([^']+)'/;
    const sharedMatch = headerPattern.exec(shared);

    expect(sharedMatch?.[1]).toBe('x-anonymous-id');

    // The client module re-exports the shared constant; it must not declare
    // its own copy, or the two could drift apart.
    expect(client).toContain("from '@/lib/client/anonymousId'");
    expect(client).toMatch(/export\s*\{\s*ANONYMOUS_ID_HEADER\s*\}/);
    expect(headerPattern.test(client)).toBe(false);
  });
});
