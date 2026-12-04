import { type NextRequest, NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

import { auth } from "@/lib/auth";

// Instantiate once — the v3 API is instance-based (matches yahoo-provider.ts pattern)
const yf = new YahooFinance();

const TRADEABLE_QUOTE_TYPES = new Set(["EQUITY", "ETF", "MUTUALFUND"]);

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (q.length < 2) return NextResponse.json([]);

  try {
    const result = (await yf.search(
      q,
      { quotesCount: 10, newsCount: 0 },
      { validateResult: false },
    )) as {
      quotes?: Array<Record<string, unknown>>;
    };

    const filtered = (result.quotes ?? [])
      .filter(
        (r) =>
          r.isYahooFinance === true &&
          typeof r.quoteType === "string" &&
          TRADEABLE_QUOTE_TYPES.has(r.quoteType),
      )
      .slice(0, 5)
      .map((r) => ({
        symbol: r.symbol as string,
        name: (r.shortname ?? r.longname ?? r.symbol) as string,
        exchDisp: (r.exchDisp ?? r.exchange) as string,
        exchange: r.exchange as string,
      }));

    return NextResponse.json(filtered);
  } catch {
    // Graceful degradation — user can still type the ticker manually
    return NextResponse.json([]);
  }
}
