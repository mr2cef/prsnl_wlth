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
import { formatNumber, formatCurrency, formatPercent } from "@/lib/format";
import { formatKpi } from "@/lib/format-kpi";

export interface HoldingRow {
  ticker: string;
  quantity: string; // serialized from Decimal.toFixed(6)
  avgCost: string; // Decimal.toFixed(4)
  totalCost: string; // Decimal.toFixed(2)
  currentPrice: string | null;
  unrealizedPnl: string | null; // total P&L incl dividends: (marketValue - totalCost + dividendsReceived)
  unrealizedPnlPct: string | null; // total return % incl dividends
  currency: string;
  dividendsReceived: string; // Decimal.toFixed(2), "0.00" if none
  totalReturnPct: string | null; // total return % incl dividends, null if no price
  // KPI fields — null means no data available (FundamentalsCache miss or null field)
  peRatio: string | null;
  pbRatio: string | null;
  dividendYield: string | null; // stored as decimal fraction e.g. 0.023 = 2.3%
  debtEquity: string | null;
  evEbitda: string | null;
  sparklineData: Array<{ close: number }>; // empty array = no history; renders — in PriceSparkline
  // FX conversion fields — added by Plan 17-02
  convertedMarketValue: string | null; // market value in depot base currency
  convertedPnl: string | null; // P&L amount in depot base currency
  depotCurrency: string; // depot's base currency for display
  fxRate: number | null; // applied FX rate, for tooltip
}

interface HoldingsTableProps {
  holdings: HoldingRow[];
  cashBalance: string; // Decimal.toFixed(2), "0.00" when no cash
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
            const pnlIsPositive = row.unrealizedPnl !== null && !row.unrealizedPnl.startsWith("-");
            const pnlIsNegative = row.unrealizedPnl !== null && row.unrealizedPnl.startsWith("-");
            const pnlClass = pnlIsPositive
              ? "text-green-500"
              : pnlIsNegative
                ? "text-red-500"
                : "text-muted-foreground";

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
                  {formatCurrency(parseFloat(row.avgCost), row.currency)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {isLoading && row.currentPrice === null ? (
                    <Skeleton className="h-4 w-20" />
                  ) : row.currentPrice !== null ? (
                    formatCurrency(parseFloat(row.currentPrice), row.currency)
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
                  )}
                </TableCell>
                <TableCell className="hidden w-24 p-1 sm:table-cell">
                  <PriceSparkline data={row.sparklineData} />
                </TableCell>
                {/* Market Value — dual-currency cell */}
                <TableCell className="tabular-nums">
                  {row.currentPrice !== null ? (
                    <div>
                      {row.convertedMarketValue !== null ? (
                        <span
                          title={
                            row.currency !== depotCurrency && row.fxRate != null
                              ? `1 ${row.currency} = ${row.fxRate.toFixed(4)} ${depotCurrency}`
                              : undefined
                          }
                        >
                          {formatCurrency(parseFloat(row.convertedMarketValue), depotCurrency)}
                        </span>
                      ) : (
                        <span>
                          {formatCurrency(
                            parseFloat(row.currentPrice) * parseFloat(row.quantity),
                            row.currency,
                          )}
                        </span>
                      )}
                      {row.currency !== depotCurrency && row.convertedMarketValue !== null && (
                        <div className="text-xs text-muted-foreground">
                          {formatCurrency(
                            parseFloat(row.currentPrice) * parseFloat(row.quantity),
                            row.currency,
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
                  )}
                </TableCell>
                {/* Total P&L — dual-currency cell */}
                <TableCell className={`tabular-nums ${pnlClass}`}>
                  {row.unrealizedPnl !== null ? (
                    <div>
                      {row.convertedPnl !== null ? (
                        <span
                          title={
                            row.currency !== depotCurrency && row.fxRate != null
                              ? `1 ${row.currency} = ${row.fxRate.toFixed(4)} ${depotCurrency}`
                              : undefined
                          }
                        >
                          {formatCurrency(parseFloat(row.convertedPnl), depotCurrency)}
                        </span>
                      ) : (
                        <span>{formatCurrency(parseFloat(row.unrealizedPnl), row.currency)}</span>
                      )}
                      {row.currency !== depotCurrency && row.convertedPnl !== null && (
                        <div className="text-xs text-muted-foreground">
                          {formatCurrency(parseFloat(row.unrealizedPnl), row.currency)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
                  )}
                </TableCell>
                <TableCell className={`tabular-nums ${pnlClass}`}>
                  {row.unrealizedPnlPct !== null ? (
                    formatPercent(parseFloat(row.unrealizedPnlPct))
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
                  )}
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
                  ) : row.dividendYield !== null ? (
                    `${formatKpi(String(parseFloat(row.dividendYield) * 100))}%`
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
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
              <TableCell
                className={`tabular-nums ${parseFloat(cashBalance) < 0 ? "text-red-500" : ""}`}
              >
                {formatCurrency(parseFloat(cashBalance), depotCurrency)}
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
