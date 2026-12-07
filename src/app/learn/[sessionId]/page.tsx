import { SessionLoader } from '@/components/learning/SessionLoader';

export const dynamic = 'force-dynamic';

/**
 * The speaking flashcard session.
 *
 * The card is loaded in the browser because the anonymous identity lives in
 * localStorage. The expected German answer never reaches the browser before
 * the learner has answered.
 */
export default async function LearnPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <SessionLoader sessionId={sessionId} />;
}
