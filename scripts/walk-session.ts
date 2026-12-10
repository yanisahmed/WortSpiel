/**
 * Walk a session through the repeat queue and report every step.
 *
 * Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/walk-session.ts
 */
import { connectToDatabase } from '../src/lib/db/connect';
import { Session } from '../src/lib/db/models/Session';
import { getVocabularyByIds } from '../src/lib/data/vocabularyRepository';
import { startSession, submitAnswer } from '../src/lib/session/sessionService';

async function main() {
  await connectToDatabase();
  const anonymousId = `walk-${Date.now()}`;
  const owner = { field: 'anonymousId' as const, value: anonymousId };

  const started = await startSession({
    owner,
    mode: 'speak',
    level: 'A1',
    topic: 'Food & Drinks',
    count: 2,
  });
  const sessionId = started.sessionId;
  console.log('session', sessionId);

  for (let step = 0; step < 10; step += 1) {
    const stored = await Session.findById(sessionId).lean();
    const queue = [
      ...(stored?.cardIds ?? []).map(String),
      ...(stored?.pendingCardIds ?? []).map(String),
    ];
    const index = stored?.currentIndex ?? 0;
    const cardId = queue[index];

    console.log(
      `step ${step}: status=${stored?.status} index=${index} queue=[${queue
        .map((id, i) => (i === index ? `*${id}` : id))
        .join(', ')}] pending=${(stored?.pendingCardIds ?? []).length}`,
    );

    if (!cardId) {
      console.log('  no card at the current index — the lesson would 404');
      break;
    }

    const vocabulary = await getVocabularyByIds([cardId]);
    const item = vocabulary[0]!;
    const word = `${item.article ?? ''} ${item.german}`.trim();

    // Answer the card wrongly first, then say it correctly when it comes
    // back. The card comes back in the pending region, which the server
    // decides — so the answer is sent to the index the server reports.
    const wrong = await submitAnswer(sessionId, owner, 'zzz-nope', index);
    console.log(
      `  wrong  -> verdict=${wrong.verdict} remaining=${wrong.remainingWrongCount} completed=${wrong.completed} next=${wrong.nextCard?.index}`,
    );
    if (wrong.completed) {
      break;
    }

    // The word comes back at the end of the queue. Walk forward to it.
    let target = wrong.nextCard!.index;
    let targetWord = word;
    for (let probe = 0; probe < 4; probe += 1) {
      const current = await Session.findById(sessionId).lean();
      const currentQueue = [
        ...(current?.cardIds ?? []).map(String),
        ...(current?.pendingCardIds ?? []).map(String),
      ];
      const cardId = currentQueue[target];
      if (!cardId) {
        break;
      }
      const vocabulary = await getVocabularyByIds([cardId]);
      const candidate = vocabulary[0]!;
      const candidateWord = `${candidate.article ?? ''} ${candidate.german}`.trim();
      if (candidateWord === word) {
        targetWord = candidateWord;
        break;
      }
      // Not the word yet — answer it wrongly and keep looking.
      const skipped = await submitAnswer(
        sessionId,
        owner,
        'zzz-nope',
        target,
      );
      console.log(
        `  skip   -> verdict=${skipped.verdict} remaining=${skipped.remainingWrongCount} next=${skipped.nextCard?.index}`,
      );
      if (skipped.completed || !skipped.nextCard) {
        break;
      }
      target = skipped.nextCard.index;
    }

    const correct = await submitAnswer(
      sessionId,
      owner,
      targetWord,
      target,
    );
    console.log(
      `  correct-> verdict=${correct.verdict} remaining=${correct.remainingWrongCount} completed=${correct.completed} correct=${correct.correctCount} wrong=${correct.incorrectCount}`,
    );
    if (correct.completed) {
      break;
    }
  }

  const final = await Session.findById(sessionId).lean();
  console.log(
    'final: status=%s index=%s pending=%s correct=%s wrong=%s',
    final?.status,
    final?.currentIndex,
    (final?.pendingCardIds ?? []).length,
    final?.correctCount,
    final?.incorrectCount,
  );
  process.exit(0);
}

void main();
