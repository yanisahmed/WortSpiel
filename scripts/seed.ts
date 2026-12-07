import { ALL_VOCABULARY } from '../src/data/vocabulary/index';
import {
  summarizeVocabulary,
  validateVocabulary,
} from './validate-vocabulary';

/**
 * Seed the vocabulary collection into MongoDB.
 *
 * The operation is idempotent: every record is upserted by
 * `level + topic + bangla`, so the script can be run as often as needed.
 */
async function main(): Promise<void> {
  const issues = validateVocabulary();
  if (issues.length > 0) {
    console.error(
      `Refusing to seed: the dataset has ${issues.length} validation issue(s). Run "npm run seed:validate" for details.`,
    );
    process.exit(1);
  }

  const summary = summarizeVocabulary();
  console.log(
    `Seeding ${summary.total} vocabulary items (A1 ${summary.byLevel.A1} · A2 ${summary.byLevel.A2} · B1 ${summary.byLevel.B1})…`,
  );

  const { upsertVocabulary } = await import(
    '../src/lib/data/vocabularyRepository'
  );
  const result = await upsertVocabulary(ALL_VOCABULARY);

  console.log(`Done. ${result.upserted} document(s) inserted or updated.`);
  process.exit(0);
}

main().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
