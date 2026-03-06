import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yf = new YahooFinance();

type RouteParams = { params: Promise<{ ticker: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticker } = await params;
  const upper = ticker.toUpperCase();

  const searchParams = request.nextUrl.searchParams;

  const toDate = searchParams.get("to")
    ? new Date(searchParams.get("to")!)
    : new Date();

  const fromDate = searchParams.get("from")
    ? new Date(searchParams.get("from")!)
    : (() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        return d;
      })();

  // Query existing cache
  let rows = await prisma.priceCache.findMany({
    where: { ticker: upper, date: { gte: fromDate, lte: toDate } },
    orderBy: { date: "asc" },
    select: { date: true, close: true, volume: true, currency: true },
  });

  // On-demand backfill: if we have fewer than 50% of expected trading days
  const calendarDays = Math.ceil(
    (toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  // ~252 trading days per year → ~252/365 per calendar day
  const expectedTradingDays = Math.floor(calendarDays * (252 / 365));
  const threshold = Math.max(1, Math.floor(expectedTradingDays * 0.5));

  if (rows.length < threshold) {
    try {
      const historical = await yf.historical(upper, {
        period1: fromDate,
        period2: toDate,
        interval: "1d",
      });

      if (historical.length > 0) {
        // Ensure Stock row exists (FK constraint on PriceCache.ticker)
        await prisma.stock.upsert({
          where: { ticker: upper },
          create: { ticker: upper },
          update: {},
        });

        // Get stock's actual currency (set during stock creation via Yahoo quote)
        const stockRow = await prisma.stock.findUnique({
          where: { ticker: upper },
          select: { currency: true },
        });

        // Batch upsert
        await prisma.$transaction(
          historical.map((h) =>
            prisma.priceCache.upsert({
              where: { ticker_date: { ticker: upper, date: h.date } },
              create: {
                ticker: upper,
                date: h.date,
                open: h.open ?? null,
                high: h.high ?? null,
                low: h.low ?? null,
                close: h.close ?? null,
                volume: h.volume ?? null,
                currency: stockRow?.currency ?? "USD",
              },
              update: {
                open: h.open ?? null,
                high: h.high ?? null,
                low: h.low ?? null,
                close: h.close ?? null,
                volume: h.volume ?? null,
              },
            })
          )
        );

        // Re-query after backfill
        rows = await prisma.priceCache.findMany({
          where: { ticker: upper, date: { gte: fromDate, lte: toDate } },
          orderBy: { date: "asc" },
          select: { date: true, close: true, volume: true, currency: true },
        });
      }
    } catch (err) {
      // Backfill failure is non-fatal — return whatever we have
      console.error(`[price-history] backfill failed for ${upper}:`, err);
    }
  }

  const currency = rows[0]?.currency ?? null;
  const data = rows.map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    close: r.close?.toNumber() ?? null,
    volume: r.volume ?? null,
  }));

  return NextResponse.json({ currency, data });
}
