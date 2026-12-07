import 'server-only';

import { connectToDatabase } from '../src/lib/db/connect';
import { Session } from '../src/lib/db/models/Session';
import { getVocabularyByIds } from '../src/lib/data/vocabularyRepository';

/**
 * Ad-hoc helper: print the expected answer for a session's current card.
 */
async function main(): Promise<void> {
  const sessionId = process.argv[2];
  const anonymousId = process.argv[3];

  await connectToDatabase();
  const session = await Session.findOne({ _id: sessionId, anonymousId }).lean();

  if (!session) {
    console.error('session not found');
    process.exit(1);
  }

  const vocabulary = await getVocabularyByIds([
    String(session.cardIds[session.currentIndex]),
  ]);
  const item = vocabulary[0];

  console.log('currentIndex =', session.currentIndex);
  console.log('totalWords =', session.totalWords);
  console.log('german =', item?.german);
  console.log('article =', item?.article);
  console.log('requireArticle =', item?.requireArticle);
  console.log('alternatives =', JSON.stringify(item?.alternatives));
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
