import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { NextRequest } from 'next/server';
import { fetchAndUpsertCalendarEvents } from '@/lib/stock/dividend-events';

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Get user's held tickers (owned depots only)
  const transactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: session.user.id } },
    select: { ticker: true, type: true },
  });

  const tickers = [
    ...new Set(
      transactions
        .filter(
          (t) => t.ticker && (t.type === 'BUY' || t.type === 'SELL')
        )
        .map((t) => t.ticker as string)
    ),
  ];

  // Fetch calendarEvents for each ticker with rate limiting
  for (const ticker of tickers) {
    await fetchAndUpsertCalendarEvents(ticker);
    await new Promise((r) => setTimeout(r, 1000)); // rate limit guard
  }

  return Response.json({ ok: true, refreshed: tickers.length });
}
