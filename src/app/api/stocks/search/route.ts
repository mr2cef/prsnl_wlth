import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import YahooFinance from 'yahoo-finance2';

// Instantiate once — the v3 API is instance-based (matches yahoo-provider.ts pattern)
const yf = new YahooFinance();

const TRADEABLE_QUOTE_TYPES = new Set(['EQUITY', 'ETF', 'MUTUALFUND']);

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const q = request.nextUrl.searchParams.get('q') ?? '';
  if (q.length < 2) return NextResponse.json([]);

  try {
    const result = await yf.search(q, { quotesCount: 10, newsCount: 0 });

    const filtered = (result.quotes ?? [])
      .filter(
        (r) =>
          r.isYahooFinance === true &&
          'quoteType' in r &&
          TRADEABLE_QUOTE_TYPES.has((r as { quoteType: string }).quoteType)
      )
      .slice(0, 5)
      .map((r) => ({
        symbol: (r as { symbol: string }).symbol,
        name:
          (r as { shortname?: string; longname?: string; symbol: string }).shortname ??
          (r as { shortname?: string; longname?: string; symbol: string }).longname ??
          (r as { symbol: string }).symbol,
        exchDisp:
          (r as { exchDisp?: string }).exchDisp ??
          (r as { exchange: string }).exchange,
        exchange: (r as { exchange: string }).exchange,
      }));

    return NextResponse.json(filtered);
  } catch {
    // Graceful degradation — user can still type the ticker manually
    return NextResponse.json([]);
  }
}
