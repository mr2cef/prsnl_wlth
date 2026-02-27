import YahooFinance from 'yahoo-finance2';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';

const yf = new YahooFinance();

/**
 * Fetches calendarEvents + summaryDetail for a ticker and upserts
 * an "announced" Dividend row if an upcoming ex-dividend date exists.
 *
 * Tickers with missing exDividendDate, dividendRate, or currency
 * are silently skipped (DIVS-02).
 */
export async function fetchAndUpsertCalendarEvents(
  ticker: string
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let result: any = null;

  try {
    result = await yf.quoteSummary(ticker, {
      modules: ['calendarEvents', 'summaryDetail'],
    });
  } catch (err) {
    // FailedYahooValidationError has partial data in .result — still usable
    if (
      err instanceof Error &&
      err.name === 'FailedYahooValidationError' &&
      'result' in err
    ) {
      result = (err as Error & { result: unknown }).result;
    } else {
      // Network error, delisted ticker, or other unrecoverable error — skip silently
      return;
    }
  }

  if (!result) return;

  const exDate: Date | undefined = result?.calendarEvents?.exDividendDate;
  const dividendRate: number | undefined =
    result?.summaryDetail?.dividendRate;
  const currency: string | undefined = result?.summaryDetail?.currency;
  const payDate: Date | undefined = result?.calendarEvents?.dividendDate;

  // DIVS-02: tickers with no calendar data silently omitted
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
      source: 'announced',
    },
    update: {
      payDate: payDate ?? null,
      amount: new Prisma.Decimal(dividendRate).dividedBy(4),
      currency,
    },
  });
}
