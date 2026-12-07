import {
  summarizeVocabulary,
  validateVocabulary,
} from './validate-vocabulary';

/**
 * CLI entry point for `npm run seed:validate`.
 *
 * Prints a summary and every issue found, then exits with code 1 when the
 * dataset has problems.
 */
function main(): void {
  const summary = summarizeVocabulary();
  const issues = validateVocabulary();

  console.log('Vocabulary dataset');
  console.log('-------------------');
  console.log(`Total items:       ${summary.total}`);
  console.log(
    `By level:          A1 ${summary.byLevel.A1} · A2 ${summary.byLevel.A2} · B1 ${summary.byLevel.B1}`,
  );
  console.log(`Topics used:       ${summary.topics}`);
  console.log(`With example:      ${summary.withExample}`);
  console.log(`With Bangla ex.:   ${summary.withBanglaExample}`);
  console.log(`With pronunciation:${summary.withPronunciation}`);
  console.log('');

  if (issues.length === 0) {
    console.log('No issues found. The dataset is ready to seed.');
    process.exit(0);
  }

  console.log(`Found ${issues.length} issue(s):`);
  for (const issue of issues) {
    console.log(
      `  [${issue.level}/${issue.topic}] ${issue.bangla} → ${issue.german}: ${issue.message}`,
    );
  }
  process.exit(1);
}

main();
