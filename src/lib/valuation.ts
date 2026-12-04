import { Prisma } from "@/generated/prisma/client";
import { computeCashFlows, computeHoldings, type TxnInput } from "@/lib/holdings";

const ZERO = new Prisma.Decimal(0);

export interface QuoteInput {
  price: number | null;
  currency: string | null;
}

export interface HoldingValuation {
  ticker: string;
  quantity: Prisma.Decimal;
  /** Cost basis in the listing currency. */
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  /** Listing currency, null when no quote is known. */
  currency: string | null;
  price: Prisma.Decimal | null;
  dividends: Prisma.Decimal;
  /** Unrealized gain plus dividends, in the listing currency. */
  pnl: Prisma.Decimal | null;
  pnlPct: Prisma.Decimal | null;
  /** Listing currency → depot currency; null when the rate is missing. */
  fxRate: Prisma.Decimal | null;
  /** Price × quantity in the listing currency; null without a price. */
  nativeMarketValue: Prisma.Decimal | null;
  /** In the depot currency; null when price or FX rate is missing. */
  marketValue: Prisma.Decimal | null;
  convertedPnl: Prisma.Decimal | null;
}

export interface DepotValuation {
  currency: string;
  holdings: HoldingValuation[];
  /**
   * Cash, invested capital and dividends are null when a transaction's currency has no
   * FX rate: leaving it out would misstate cash, adding it unconverted is wrong.
   */
  cash: Prisma.Decimal | null;
  invested: Prisma.Decimal | null;
  dividends: Prisma.Decimal | null;
  /** Sum of the holdings that could be valued, in the depot currency. */
  stockValue: Prisma.Decimal;
  /** Stock value plus cash; null when cash is unknown. */
  totalValue: Prisma.Decimal | null;
  /** Null while a holding has no price or FX rate: its cost is in `invested` but its value is not. */
  pnl: Prisma.Decimal | null;
  pnlPct: Prisma.Decimal | null;
  /** Foreign listing currencies held. */
  foreignCurrencies: string[];
  /** Some holdings are left out of the totals for lack of a price or FX rate. */
  missingPrices: boolean;
  missingFxRates: boolean;
}

const percentOf = (part: Prisma.Decimal, whole: Prisma.Decimal) =>
  whole.isZero() ? null : part.dividedBy(whole).times(100);

/**
 * Values a depot at current prices: holdings (WACB), cash, invested capital and P&L,
 * all in the depot currency. Pure: quotes and FX rates are passed in.
 *
 * Holdings without a price or FX rate are left out of the totals instead of being
 * added unconverted, and flagged via `missingPrices` / `missingFxRates`.
 *
 * @param transactions sorted by date ascending
 * @param fxRates listing currency → rate to the depot currency (null if unavailable)
 */
export function valueDepot(
  transactions: TxnInput[],
  quotes: Map<string, QuoteInput | null>,
  fxRates: Map<string, number | null>,
  depotCurrency: string,
): DepotValuation {
  const rateTo = (currency: string | null | undefined): number | null =>
    currency == null || currency === depotCurrency ? 1 : (fxRates.get(currency) ?? null);

  // TODO(#1): use the stored trade-day Transaction.fxRate once it is recorded; until then
  // foreign trades and dividends are converted at the current rate
  const unconvertible = transactions.some((t) => rateTo(t.currency) == null);
  const flows = unconvertible
    ? null
    : computeCashFlows(
        transactions.map((t) => {
          const rate = rateTo(t.currency) ?? 1;
          return rate !== 1 ? { ...t, fxRate: new Prisma.Decimal(rate) } : t;
        }),
      );

  const dividendsByTicker = new Map<string, Prisma.Decimal>();
  for (const t of transactions) {
    if (t.type === "DIVIDEND" && t.ticker != null) {
      dividendsByTicker.set(t.ticker, (dividendsByTicker.get(t.ticker) ?? ZERO).plus(t.price));
    }
  }

  const holdings = [...computeHoldings(transactions).values()].map((h): HoldingValuation => {
    const quote = quotes.get(h.ticker) ?? null;
    const currency = quote?.currency ?? null;
    const price = quote?.price != null ? new Prisma.Decimal(quote.price) : null;
    const dividends = dividendsByTicker.get(h.ticker) ?? ZERO;
    const pnl = price ? price.minus(h.avgCost).times(h.quantity).plus(dividends) : null;
    const rate = currency != null ? rateTo(currency) : null;
    const fxRate = rate != null ? new Prisma.Decimal(rate) : null;
    return {
      ...h,
      currency,
      price,
      dividends,
      pnl,
      pnlPct: pnl ? percentOf(pnl, h.totalCost) : null,
      fxRate,
      nativeMarketValue: price ? price.times(h.quantity) : null,
      marketValue: price && fxRate ? price.times(h.quantity).times(fxRate) : null,
      // TODO(#1): convert the cost part at the trade-day rate instead of today's
      convertedPnl: pnl && fxRate ? pnl.times(fxRate) : null,
    };
  });

  const stockValue = holdings.reduce((sum, h) => sum.plus(h.marketValue ?? ZERO), ZERO);
  const totalValue = flows ? stockValue.plus(flows.cash) : null;
  const missingPrices = holdings.some((h) => h.price == null);
  const missingFxRates = unconvertible || holdings.some((h) => h.price != null && h.fxRate == null);
  const pnl =
    flows && totalValue && !missingPrices && !missingFxRates
      ? totalValue.minus(flows.invested)
      : null;

  return {
    currency: depotCurrency,
    holdings,
    cash: flows?.cash ?? null,
    invested: flows?.invested ?? null,
    dividends: flows?.dividends ?? null,
    stockValue,
    totalValue,
    pnl,
    pnlPct: pnl && flows?.invested.gt(0) ? percentOf(pnl, flows.invested) : null,
    foreignCurrencies: [
      ...new Set(
        holdings.flatMap((h) => (h.currency && h.currency !== depotCurrency ? [h.currency] : [])),
      ),
    ],
    missingPrices,
    missingFxRates,
  };
}

// ─── Serialization for the RSC boundary ───────────────────────────────────────

/** A holding as sent to client components: Decimals become fixed-point strings. */
export interface HoldingDto {
  ticker: string;
  quantity: string;
  avgCost: string;
  totalCost: string;
  currentPrice: string | null;
  /** Unrealized gain plus dividends, listing currency. */
  unrealizedPnl: string | null;
  unrealizedPnlPct: string | null;
  /** Listing currency, "N/A" when unknown. */
  currency: string;
  nativeMarketValue: string | null;
  /** Depot currency. */
  convertedMarketValue: string | null;
  convertedPnl: string | null;
  fxRate: number | null;
}

export function toHoldingDto(h: HoldingValuation): HoldingDto {
  return {
    ticker: h.ticker,
    quantity: h.quantity.toFixed(6),
    avgCost: h.avgCost.toFixed(4),
    totalCost: h.totalCost.toFixed(2),
    currentPrice: h.price?.toFixed(4) ?? null,
    unrealizedPnl: h.pnl?.toFixed(2) ?? null,
    unrealizedPnlPct: h.pnlPct?.toFixed(2) ?? null,
    currency: h.currency ?? "N/A",
    nativeMarketValue: h.nativeMarketValue?.toFixed(2) ?? null,
    convertedMarketValue: h.marketValue?.toFixed(2) ?? null,
    convertedPnl: h.convertedPnl?.toFixed(2) ?? null,
    fxRate: h.fxRate?.toNumber() ?? null,
  };
}
