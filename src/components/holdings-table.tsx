"use client";

import Link from "next/link";

import { PriceSparkline } from "@/components/price-sparkline";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Money, Percent } from "@/components/value";
import { gainLossClass } from "@/lib/format";
import { formatKpi, formatYield } from "@/lib/format-kpi";
import { cn } from "@/lib/utils";
import type { HoldingDto } from "@/lib/valuation";

export interface HoldingRow extends HoldingDto {
  // Fundamentals; null = no data, shown as N/A
  peRatio: string | null;
  pbRatio: string | null;
  dividendYield: string | null; // fraction, e.g. 0.023 = 2.3%
  debtEquity: string | null;
  evEbitda: string | null;
  sparklineData: Array<{ close: number }>;
}

interface HoldingsTableProps {
  holdings: HoldingRow[];
  /** Decimal.toFixed(2), "0.00" when no cash, null when unknown (missing FX rate) */
  cashBalance: string | null;
  depotCurrency: string; // from depot.currency (e.g. "EUR")
  isLoading?: boolean;
  fxUnavailable?: boolean;
  fxTimestamp?: string | null;
  hasForeignCurrencies?: boolean;
}

/** Strip trailing zeros from a fixed-decimal string e.g. "10.000000" -> "10" */
function stripTrailingZeros(value: string): string {
  if (!value.includes(".")) return value;
  return value.replace(/\.?0+$/, "");
}

export function HoldingsTable({
  holdings,
  cashBalance,
  depotCurrency,
  isLoading,
  fxUnavailable,
  fxTimestamp,
  hasForeignCurrencies,
}: HoldingsTableProps) {
  if (holdings.length === 0 && cashBalance === "0.00") {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-muted-foreground">
          No holdings yet. Add your first transaction above.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      {fxUnavailable && (
        <div className="mb-2 rounded bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          FX rates unavailable — showing native currencies
        </div>
      )}
      {hasForeignCurrencies && fxTimestamp && !fxUnavailable && (
        <p className="mb-2 text-xs text-muted-foreground">FX rates as of {fxTimestamp}</p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ticker</TableHead>
            <TableHead>Qty</TableHead>
            <TableHead>Avg Cost</TableHead>
            <TableHead>Current Price</TableHead>
            <TableHead className="hidden w-24 sm:table-cell">Trend</TableHead>
            <TableHead>Market Value</TableHead>
            <TableHead>Total P&amp;L</TableHead>
            <TableHead>Total Return</TableHead>
            <TableHead className="text-right">P/E</TableHead>
            <TableHead className="text-right">P/B</TableHead>
            <TableHead className="text-right">Div Yield</TableHead>
            <TableHead className="text-right">D/E</TableHead>
            <TableHead className="text-right">EV/EBITDA</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {holdings.map((row) => {
            const pnlClass = gainLossClass(
              row.unrealizedPnl === null ? null : Number(row.unrealizedPnl),
            );

            return (
              <TableRow key={row.ticker}>
                <TableCell className="font-medium">
                  <Link
                    href={`/stocks/${row.ticker}`}
                    className="hover:text-primary hover:underline"
                  >
                    {row.ticker}
                  </Link>
                </TableCell>
                <TableCell className="tabular-nums">{stripTrailingZeros(row.quantity)}</TableCell>
                <TableCell className="tabular-nums">
                  <Money value={row.avgCost} currency={row.currency} />
                </TableCell>
                <TableCell className="tabular-nums">
                  {isLoading && row.currentPrice === null ? (
                    <Skeleton className="h-4 w-20" />
                  ) : (
                    <Money value={row.currentPrice} currency={row.currency} />
                  )}
                </TableCell>
                <TableCell className="hidden w-24 p-1 sm:table-cell">
                  <PriceSparkline data={row.sparklineData} />
                </TableCell>
                <TableCell className="tabular-nums">
                  <DualCurrencyValue
                    native={row.nativeMarketValue}
                    converted={row.convertedMarketValue}
                    row={row}
                    depotCurrency={depotCurrency}
                  />
                </TableCell>
                <TableCell className={`tabular-nums ${pnlClass}`}>
                  <DualCurrencyValue
                    native={row.unrealizedPnl}
                    converted={row.convertedPnl}
                    row={row}
                    depotCurrency={depotCurrency}
                  />
                </TableCell>
                <TableCell className={`tabular-nums ${pnlClass}`}>
                  <Percent value={row.unrealizedPnlPct} />
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                  {isLoading && row.peRatio === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    formatKpi(row.peRatio)
                  )}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                  {isLoading && row.pbRatio === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    formatKpi(row.pbRatio)
                  )}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                  {isLoading && row.dividendYield === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    formatYield(row.dividendYield)
                  )}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                  {isLoading && row.debtEquity === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    formatKpi(row.debtEquity)
                  )}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                  {isLoading && row.evEbitda === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    formatKpi(row.evEbitda)
                  )}
                </TableCell>
              </TableRow>
            );
          })}
          {cashBalance !== "0.00" && (
            <TableRow className="border-t border-border/50">
              <TableCell className="font-medium text-muted-foreground italic">CASH</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className={cn("tabular-nums", Number(cashBalance) < 0 && "text-red-500")}>
                <Money value={cashBalance} currency={depotCurrency} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * An amount in the depot currency with the listing-currency amount below it for
 * foreign holdings. Falls back to the listing currency when no FX rate is known.
 */
function DualCurrencyValue({
  native,
  converted,
  row,
  depotCurrency,
}: {
  native: string | null;
  converted: string | null;
  row: HoldingRow;
  depotCurrency: string;
}) {
  if (native === null) return <span className="text-muted-foreground">N/A</span>;
  if (converted === null) return <Money value={native} currency={row.currency} />;

  const foreign = row.currency !== depotCurrency;
  return (
    <div>
      <span
        title={
          foreign && row.fxRate != null
            ? `1 ${row.currency} = ${row.fxRate.toFixed(4)} ${depotCurrency}`
            : undefined
        }
      >
        <Money value={converted} currency={depotCurrency} />
      </span>
      {foreign && (
        <div className="text-xs text-muted-foreground">
          <Money value={native} currency={row.currency} />
        </div>
      )}
    </div>
  );
}
