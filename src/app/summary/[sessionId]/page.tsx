import { SessionSummary } from '@/components/learning/SessionSummary';

export const dynamic = 'force-dynamic';

/**
 * The session summary screen.
 */
export default async function SummaryPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <SessionSummary sessionId={sessionId} />;
}
