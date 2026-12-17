import { Prisma } from "@/generated/prisma/client";
import { groupBy } from "@/lib/utils";
import type { DepotValuation } from "@/lib/valuation";

/** Totals of all depots in one currency, serialized for the client. */
export interface CurrencyGroupSummary {
  currency: string;
  totalMarketValue: number;
  totalInvested: number;
  /** Null while a depot has holdings without price or FX rate. */
  pnl: number | null;
  /** Holdings left out of the market value for lack of a price or FX rate. */
  excluded: string[];
  pnlPct: number | null;
}

export interface AllocationEntry {
  name: string;
  /** Market value; the chart computes the shares. */
  value: number;
}

interface ValuedDepot {
  name: string;
  currency: string;
  valuation: Pick<DepotValuation, "totalValue" | "invested" | "excludedTickers">;
}

const ZERO = new Prisma.Decimal(0);
const sum = (values: Prisma.Decimal[]) => values.reduce((a, b) => a.plus(b), ZERO);

/**
 * Totals and allocation per depot currency. Depots in different currencies are not
 * added up. A group whose value leaves out holdings lists them in `excluded` and has no P&L.
 */
export function summarizeByCurrency(depots: ValuedDepot[]) {
  return [...groupBy(depots, (d) => d.currency)].map(([currency, group]) => {
    const value = sum(group.map((d) => d.valuation.totalValue));
    const invested = sum(group.map((d) => d.valuation.invested));
    // A depot with an unvalued holding has its cost in `invested` but not its value
    const excluded = [...new Set(group.flatMap((d) => d.valuation.excludedTickers))];
    const pnl = excluded.length > 0 ? null : value.minus(invested);
    const summary: CurrencyGroupSummary = {
      currency,
      totalMarketValue: value.toNumber(),
      totalInvested: invested.toNumber(),
      pnl: pnl?.toNumber() ?? null,
      pnlPct: pnl && invested.gt(0) ? pnl.dividedBy(invested).times(100).toNumber() : null,
      excluded,
    };
    const allocation: AllocationEntry[] = group.map((d) => ({
      name: d.name,
      value: d.valuation.totalValue.toNumber(),
    }));
    return { summary, allocation };
  });
}
