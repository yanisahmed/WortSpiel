/**
 * Grade a transcript against a vocabulary item straight from the database.
 *
 * Usage: npx tsx scripts/check-grade.ts "<german word>" "<transcript>"
 */
import { connectToDatabase } from '../src/lib/db/connect';
import { Vocabulary } from '../src/lib/db/models/Vocabulary';
import { validateAnswer } from '../src/lib/validation/germanAnswer';

async function main() {
  const [german, transcript] = process.argv.slice(2);
  if (!german || !transcript) {
    console.error('Usage: check-grade <german> <transcript>');
    process.exit(1);
  }

  await connectToDatabase();
  const item = await Vocabulary.findOne({ german }).lean();
  if (!item) {
    console.error(`No vocabulary item for "${german}"`);
    process.exit(1);
  }

  const result = validateAnswer(transcript, {
    german: item.german,
    alternatives: item.alternatives,
    article: item.article ?? undefined,
    partOfSpeech: item.partOfSpeech,
    requireArticle: item.requireArticle,
  });
  console.log(
    JSON.stringify(
      {
        german: item.german,
        article: item.article,
        partOfSpeech: item.partOfSpeech,
        requireArticle: item.requireArticle,
        alternatives: item.alternatives,
        transcript,
        verdict: result.verdict,
        matchedForm: result.matchedForm,
        acceptedForms: result.acceptedForms,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

void main();
