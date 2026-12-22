import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { majorCurrency } from "./minor-unit";
import { loadQuoteSummary } from "./quote-summary";

/**
 * Fetches calendarEvents + summaryDetail for a ticker and upserts
 * an "announced" Dividend row if an upcoming ex-dividend date exists.
 *
 * Tickers with missing exDividendDate, dividendRate, or currency
 * are silently skipped.
 */
export async function fetchAndUpsertCalendarEvents(ticker: string): Promise<void> {
  const result = await loadQuoteSummary(ticker, ["calendarEvents", "summaryDetail"]);
  if (!result) return;

  const exDate = result.calendarEvents?.exDividendDate;
  const dividendRate = result.summaryDetail?.dividendRate;
  // Yahoo labels London dividends GBp but gives the rate in pounds: fix only the label
  const rawCurrency = result.summaryDetail?.currency;
  const currency = rawCurrency && majorCurrency(rawCurrency);
  const payDate = result.calendarEvents?.dividendDate;

  if (!exDate || !dividendRate || !currency) return;

  // Ensure Stock FK exists
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker },
    update: {},
  });

  // Upsert announced dividend row — composite PK [ticker, exDate]
  // dividendRate is the ANNUAL forward dividend rate; divide by 4 (quarterly default)
  await prisma.dividend.upsert({
    where: { ticker_exDate: { ticker, exDate } },
    create: {
      ticker,
      exDate,
      payDate: payDate ?? null,
      amount: new Prisma.Decimal(dividendRate).dividedBy(4),
      currency,
      source: "announced",
    },
    update: {
      payDate: payDate ?? null,
      amount: new Prisma.Decimal(dividendRate).dividedBy(4),
      currency,
    },
  });
}
