import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Remove vocabulary entries by their German word from a seed file.
 *
 * Usage: tsx scripts/trim-vocabulary.ts <a1|a2|b1> <germanWord> [...]
 *
 * The seed files are plain arrays of object literals, so the entries are
 * located by scanning for the `german: '<word>'` marker and removing the
 * enclosing object literal.
 */
function main(): void {
  const [level, ...words] = process.argv.slice(2);

  if (!level || words.length === 0) {
    console.error('Usage: tsx scripts/trim-vocabulary.ts <a1|a2|b1> <germanWord>...');
    process.exit(1);
  }

  const filePath = join(__dirname, '..', 'src', 'data', 'vocabulary', `${level}.ts`);
  let working = readFileSync(filePath, 'utf8');

  for (const word of words) {
    const marker = `german: '${word}',`;
    const markerIndex = working.indexOf(marker);

    if (markerIndex === -1) {
      console.error(`Not found: ${word}`);
      // Persist the removals made so far so the work is not lost.
      writeFileSync(filePath, working, 'utf8');
      console.error(`Saved ${filePath} with the removals applied so far.`);
      process.exit(1);
    }

    // Walk backwards to the opening brace of the object literal.
    let start = working.lastIndexOf('  {', markerIndex);
    if (start === -1) {
      console.error(`Could not locate object start for ${word}`);
      process.exit(1);
    }

    // Walk forward to the closing brace at the same indentation.
    const closingIndex = working.indexOf('\n  },', markerIndex);
    if (closingIndex === -1) {
      console.error(`Could not locate object end for ${word}`);
      process.exit(1);
    }

    const end = closingIndex + '\n  },'.length;
    // Also swallow the blank line that follows the entry.
    let tail = end;
    if (working.slice(tail, tail + 1) === '\n') {
      tail += 1;
    }

    working = working.slice(0, start) + working.slice(tail);
    console.log(`Removed: ${word}`);
  }

  writeFileSync(filePath, working, 'utf8');
  console.log(`Updated ${filePath}`);
}

main();
