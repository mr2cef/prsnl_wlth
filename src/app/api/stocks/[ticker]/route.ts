import { auth } from '@/lib/auth';
import { getCachedQuote, getCachedFundamentals } from '@/lib/stock/service';
import { NextRequest, NextResponse } from 'next/server';

type RouteParams = { params: Promise<{ ticker: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { ticker } = await params; // Next.js 16: params is a Promise

  if (!ticker || typeof ticker !== 'string' || ticker.trim() === '') {
    return NextResponse.json({ error: 'ticker is required' }, { status: 400 });
  }

  // Cache-first: service layer handles TTL, provider fallback, and null on failure
  const [quote, fundamentals] = await Promise.all([
    getCachedQuote(ticker),
    getCachedFundamentals(ticker),
  ]);

  // Always return 200 with both fields — null is valid (STOCK-03 graceful N/A)
  // BigInt fields (revenue, marketCap, etc.) must be serialized as strings
  return new Response(
    JSON.stringify({ quote, fundamentals }, (_, v) =>
      typeof v === 'bigint' ? v.toString() : v
    ),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}
