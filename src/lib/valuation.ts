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
  /** Cost basis in `costCurrency`. */
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  /** The currency paid, or the depot currency if purchases mix several; null when unknown. */
  costCurrency: string | null;
  /** Cost in the depot currency at the trade-day rates. */
  depotCost: Prisma.Decimal;
  /** Listing currency, null when no quote is known. */
  currency: string | null;
  price: Prisma.Decimal | null;
  /** Unrealized gain plus dividends, in the listing currency; null if any was booked in another. */
  pnl: Prisma.Decimal | null;
  /** convertedPnl to depotCost when the rate is known, else pnl to totalCost. */
  pnlPct: Prisma.Decimal | null;
  /** Listing currency → depot currency; null when the rate is missing. */
  fxRate: Prisma.Decimal | null;
  /** Price × quantity in the listing currency; null without a price. */
  nativeMarketValue: Prisma.Decimal | null;
  /** In the depot currency; null when price or FX rate is missing. */
  marketValue: Prisma.Decimal | null;
  /** Market value minus cost plus dividends, in the depot currency (cost at trade-day rates). */
  convertedPnl: Prisma.Decimal | null;
}

export interface DepotValuation {
  currency: string;
  holdings: HoldingValuation[];
  /** Cash, invested capital and dividends, converted at each transaction's trade-day rate. */
  cash: Prisma.Decimal;
  invested: Prisma.Decimal;
  dividends: Prisma.Decimal;
  /** Sum of the holdings that could be valued, in the depot currency. */
  stockValue: Prisma.Decimal;
  /** Stock value plus cash. */
  totalValue: Prisma.Decimal;
  /** Null while a holding has no price or FX rate: its cost is in `invested` but its value is not. */
  pnl: Prisma.Decimal | null;
  pnlPct: Prisma.Decimal | null;
  /** Foreign listing currencies held. */
  foreignCurrencies: string[];
  /** Some holdings are left out of the totals for lack of a price or FX rate. */
  missingPrices: boolean;
  missingFxRates: boolean;
  /** Tickers left out of the totals (no price or FX rate), to mark partial sums. */
  excludedTickers: string[];
}

/** Dividends of one ticker as booked and in the depot currency. */
interface DividendSum {
  native: Prisma.Decimal;
  depot: Prisma.Decimal;
  currencies: (string | undefined)[];
}
const NO_DIVIDENDS: DividendSum = { native: ZERO, depot: ZERO, currencies: [] };

const percentOf = (part: Prisma.Decimal, whole: Prisma.Decimal) =>
  whole.isZero() ? null : part.dividedBy(whole).times(100);

/**
 * Values a depot at current prices: holdings (WACB), cash, invested capital and P&L,
 * all in the depot currency. Pure: quotes and FX rates are passed in.
 *
 * Current values use today's rate (`fxRates`); cost, cash and dividends use each
 * transaction's stored trade-day `fxRate`.
 *
 * Holdings without a price or FX rate are left out of the totals instead of being
 * added unconverted, and flagged via `missingPrices` / `missingFxRates`.
 *
 * @param transactions sorted by date ascending
 * @param fxRates listing currency → today's rate to the depot currency (null if unavailable)
 */
export function valueDepot(
  transactions: TxnInput[],
  quotes: Map<string, QuoteInput | null>,
  fxRates: Map<string, number | null>,
  depotCurrency: string,
): DepotValuation {
  const rateTo = (currency: string): number | null =>
    currency === depotCurrency ? 1 : (fxRates.get(currency) ?? null);
  const flows = computeCashFlows(transactions);

  const dividendsByTicker = new Map<string, DividendSum>();
  for (const t of transactions) {
    if (t.type === "DIVIDEND" && t.ticker != null) {
      const sum = dividendsByTicker.get(t.ticker) ?? NO_DIVIDENDS;
      dividendsByTicker.set(t.ticker, {
        native: sum.native.plus(t.price),
        depot: sum.depot.plus(t.price.times(t.fxRate ?? 1)),
        currencies: [...sum.currencies, t.currency],
      });
    }
  }

  const holdings = [...computeHoldings(transactions).values()].map((h): HoldingValuation => {
    const quote = quotes.get(h.ticker) ?? null;
    const currency = quote?.currency ?? null;
    const price = quote?.price != null ? new Prisma.Decimal(quote.price) : null;
    const dividends = dividendsByTicker.get(h.ticker) ?? NO_DIVIDENDS;
    // A share listed in NOK but paid in EUR has no cost in NOK to compare the price with
    const allNative = [h.costCurrency, ...dividends.currencies].every(
      (c) => c === undefined || c === currency,
    );
    const pnl =
      price && allNative ? price.minus(h.avgCost).times(h.quantity).plus(dividends.native) : null;
    const rate = currency != null ? rateTo(currency) : null;
    const fxRate = rate != null ? new Prisma.Decimal(rate) : null;
    const marketValue = price && fxRate ? price.times(h.quantity).times(fxRate) : null;
    const convertedPnl = marketValue ? marketValue.minus(h.depotCost).plus(dividends.depot) : null;
    return {
      ...h,
      ...(h.costCurrency === null
        ? {
            avgCost: h.depotCost.dividedBy(h.quantity),
            totalCost: h.depotCost,
            costCurrency: depotCurrency,
          }
        : { costCurrency: h.costCurrency ?? currency }),
      currency,
      price,
      pnl,
      // Same basis as the P&L shown next to it: converted when the rate is known
      pnlPct: convertedPnl
        ? percentOf(convertedPnl, h.depotCost)
        : pnl
          ? percentOf(pnl, h.totalCost)
          : null,
      fxRate,
      nativeMarketValue: price ? price.times(h.quantity) : null,
      marketValue,
      convertedPnl,
    };
  });

  const stockValue = holdings.reduce((sum, h) => sum.plus(h.marketValue ?? ZERO), ZERO);
  const totalValue = stockValue.plus(flows.cash);
  const missingPrices = holdings.some((h) => h.price == null);
  const missingFxRates = holdings.some((h) => h.price != null && h.fxRate == null);
  const pnl = !missingPrices && !missingFxRates ? totalValue.minus(flows.invested) : null;

  return {
    currency: depotCurrency,
    holdings,
    cash: flows.cash,
    invested: flows.invested,
    dividends: flows.dividends,
    stockValue,
    totalValue,
    pnl,
    pnlPct: pnl && flows.invested.gt(0) ? percentOf(pnl, flows.invested) : null,
    foreignCurrencies: [
      ...new Set(
        holdings.flatMap((h) => (h.currency && h.currency !== depotCurrency ? [h.currency] : [])),
      ),
    ],
    missingPrices,
    missingFxRates,
    excludedTickers: holdings.flatMap((h) => (h.marketValue == null ? [h.ticker] : [])),
  };
}

// ─── Serialization for the RSC boundary ───────────────────────────────────────

/** A holding as sent to client components: Decimals become fixed-point strings. */
export interface HoldingDto {
  ticker: string;
  quantity: string;
  avgCost: string;
  totalCost: string;
  /** Currency of avgCost and totalCost: the one paid. */
  costCurrency: string | null;
  currentPrice: string | null;
  /** Unrealized gain plus dividends, listing currency; null if bought in another. */
  unrealizedPnl: string | null;
  unrealizedPnlPct: string | null;
  /** Listing currency, null when unknown (no quote). */
  currency: string | null;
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
    costCurrency: h.costCurrency,
    currentPrice: h.price?.toFixed(4) ?? null,
    unrealizedPnl: h.pnl?.toFixed(2) ?? null,
    unrealizedPnlPct: h.pnlPct?.toFixed(2) ?? null,
    currency: h.currency,
    nativeMarketValue: h.nativeMarketValue?.toFixed(2) ?? null,
    convertedMarketValue: h.marketValue?.toFixed(2) ?? null,
    convertedPnl: h.convertedPnl?.toFixed(2) ?? null,
    fxRate: h.fxRate?.toNumber() ?? null,
  };
}
