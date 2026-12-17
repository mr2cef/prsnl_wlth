"use client";

import Link from "next/link";

import { DualCurrencyValue } from "@/components/dual-currency-value";
import { EmptyState } from "@/components/empty-state";
import { FormWarning } from "@/components/form-message";
import { Sparkline } from "@/components/sparkline";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Money, Percent } from "@/components/value";
import { formatQuantity, formatUnvalued } from "@/lib/format";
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
  /** Depot total incl. cash as Decimal.toFixed(2); null hides the total row. */
  totalMarketValue: string | null;
  /** Holdings left out of the total (no price or FX rate). */
  excludedTickers: string[];
}

/** Number columns: right-aligned, header aligned like its column. */
const NUM = "text-right tabular-nums";

const FUNDAMENTALS = [
  { key: "peRatio", label: "P/E", format: formatKpi },
  { key: "pbRatio", label: "P/B", format: formatKpi },
  { key: "dividendYield", label: "Div yield", format: formatYield },
  { key: "debtEquity", label: "D/E", format: formatKpi },
  { key: "evEbitda", label: "EV/EBITDA", format: formatKpi },
] as const satisfies ReadonlyArray<{
  key: keyof HoldingRow;
  label: string;
  format: (value: string | null) => string;
}>;

export function HoldingsTable({
  holdings,
  cashBalance,
  depotCurrency,
  isLoading,
  fxUnavailable,
  fxTimestamp,
  hasForeignCurrencies,
  totalMarketValue,
  excludedTickers,
}: HoldingsTableProps) {
  if (holdings.length === 0 && cashBalance === "0.00") {
    return (
      <EmptyState
        title="No holdings yet"
        description="Add a purchase or a deposit to start tracking this depot."
      />
    );
  }

  const excludedNote = formatUnvalued(excludedTickers, "excluded");

  return (
    <div className="overflow-x-auto">
      {fxUnavailable && (
        <div className="mb-2">
          <FormWarning message="FX rates unavailable: amounts are shown in their listing currency." />
        </div>
      )}
      {hasForeignCurrencies && fxTimestamp && !fxUnavailable && (
        <p className="mb-2 text-xs text-muted-foreground">FX rates as of {fxTimestamp}</p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ticker</TableHead>
            <TableHead className={NUM}>Qty</TableHead>
            <TableHead className={NUM}>Avg cost</TableHead>
            <TableHead className={NUM}>Price</TableHead>
            <TableHead className="hidden w-24 sm:table-cell">
              <span className="sr-only">30-day trend</span>
            </TableHead>
            <TableHead className={NUM}>Market value</TableHead>
            <TableHead className={NUM}>P&amp;L</TableHead>
            <TableHead className={NUM}>Return</TableHead>
            {FUNDAMENTALS.map(({ key, label }) => (
              <TableHead key={key} className={NUM}>
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {holdings.map((row) => (
            <TableRow key={row.ticker}>
              <TableCell>
                <Link
                  href={`/stocks/${row.ticker}`}
                  className="font-mono text-[13px] font-medium hover:underline"
                >
                  {row.ticker}
                </Link>
              </TableCell>
              <TableCell className={NUM}>{formatQuantity(row.quantity)}</TableCell>
              <TableCell className={NUM}>
                <Money value={row.avgCost} currency={row.currency} />
              </TableCell>
              <TableCell className={NUM}>
                {isLoading && row.currentPrice === null ? (
                  <Skeleton className="ml-auto h-4 w-20" />
                ) : (
                  <Money value={row.currentPrice} currency={row.currency} />
                )}
              </TableCell>
              <TableCell className="hidden w-24 p-1 sm:table-cell">
                <Sparkline values={row.sparklineData.map((p) => p.close)} colored />
              </TableCell>
              <TableCell className={NUM}>
                <DualCurrencyValue
                  native={row.nativeMarketValue}
                  converted={row.convertedMarketValue}
                  currency={row.currency}
                  fxRate={row.fxRate}
                  depotCurrency={depotCurrency}
                />
              </TableCell>
              <TableCell className={NUM}>
                <DualCurrencyValue
                  native={row.unrealizedPnl}
                  converted={row.convertedPnl}
                  currency={row.currency}
                  fxRate={row.fxRate}
                  depotCurrency={depotCurrency}
                  colored
                />
              </TableCell>
              <TableCell className={NUM}>
                <Percent value={row.unrealizedPnlPct} colored />
              </TableCell>
              {FUNDAMENTALS.map(({ key, format }) => (
                <TableCell key={key} className={cn(NUM, "text-muted-foreground")}>
                  {isLoading && row[key] === null ? (
                    <Skeleton className="ml-auto h-4 w-10" />
                  ) : (
                    format(row[key])
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {cashBalance !== "0.00" && (
            <TableRow>
              <TableCell className="text-muted-foreground">Cash</TableCell>
              <TableCell colSpan={4} className="hidden sm:table-cell" />
              <TableCell colSpan={3} className="sm:hidden" />
              <TableCell className={cn(NUM, "text-muted-foreground")}>
                <Money
                  value={cashBalance}
                  currency={depotCurrency}
                  className={cn(Number(cashBalance) < 0 && "text-loss")}
                />
              </TableCell>
              <TableCell colSpan={2 + FUNDAMENTALS.length} />
            </TableRow>
          )}
        </TableBody>
        {totalMarketValue !== null && (
          <TableFooter className="border-border-strong bg-transparent">
            <TableRow>
              <TableCell className="font-semibold">Total</TableCell>
              <TableCell colSpan={4} className="hidden sm:table-cell" />
              <TableCell colSpan={3} className="sm:hidden" />
              <TableCell className={cn(NUM, "font-semibold")}>
                <Money value={totalMarketValue} currency={depotCurrency} />
                {excludedNote && (
                  <div className="text-xs font-normal text-warn">{excludedNote}</div>
                )}
              </TableCell>
              <TableCell colSpan={2 + FUNDAMENTALS.length} />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}
