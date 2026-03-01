'use client';

import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatKpi } from '@/lib/format-kpi';
import { formatNumber, formatCurrency, formatPercent } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import { PriceSparkline } from '@/components/price-sparkline';

export interface HoldingRow {
  ticker: string;
  quantity: string;         // serialized from Decimal.toFixed(6)
  avgCost: string;          // Decimal.toFixed(4)
  totalCost: string;        // Decimal.toFixed(2)
  currentPrice: string | null;
  unrealizedPnl: string | null;     // total P&L incl dividends: (marketValue - totalCost + dividendsReceived)
  unrealizedPnlPct: string | null;  // total return % incl dividends
  currency: string;
  dividendsReceived: string;        // Decimal.toFixed(2), "0.00" if none
  totalReturnPct: string | null;    // total return % incl dividends, null if no price
  // KPI fields — null means no data available (FundamentalsCache miss or null field)
  peRatio: string | null;
  pbRatio: string | null;
  dividendYield: string | null;  // stored as decimal fraction e.g. 0.023 = 2.3%
  debtEquity: string | null;
  evEbitda: string | null;
  sparklineData: Array<{ close: number }>; // empty array = no history; renders — in PriceSparkline
}

interface HoldingsTableProps {
  holdings: HoldingRow[];
  cashBalance: string;    // Decimal.toFixed(2), "0.00" when no cash
  depotCurrency: string;  // from depot.currency (e.g. "EUR")
  isLoading?: boolean;
}

/** Strip trailing zeros from a fixed-decimal string e.g. "10.000000" -> "10" */
function stripTrailingZeros(value: string): string {
  if (!value.includes('.')) return value;
  return value.replace(/\.?0+$/, '');
}

export function HoldingsTable({ holdings, cashBalance, depotCurrency, isLoading }: HoldingsTableProps) {
  if (holdings.length === 0 && cashBalance === '0.00') {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground text-sm">
          No holdings yet. Add your first transaction above.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ticker</TableHead>
            <TableHead>Qty</TableHead>
            <TableHead>Avg Cost</TableHead>
            <TableHead>Current Price</TableHead>
            <TableHead className="hidden sm:table-cell w-24">Trend</TableHead>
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
            const pnlIsPositive =
              row.unrealizedPnl !== null && !row.unrealizedPnl.startsWith('-');
            const pnlIsNegative =
              row.unrealizedPnl !== null && row.unrealizedPnl.startsWith('-');
            const pnlClass = pnlIsPositive
              ? 'text-green-500'
              : pnlIsNegative
                ? 'text-red-500'
                : 'text-muted-foreground';

            return (
              <TableRow key={row.ticker}>
                <TableCell className="font-medium">
                  <Link href={`/dcf/${row.ticker}`} className="hover:underline hover:text-primary">
                    {row.ticker}
                  </Link>
                </TableCell>
                <TableCell className="tabular-nums">{stripTrailingZeros(row.quantity)}</TableCell>
                <TableCell className="tabular-nums">
                  {formatCurrency(parseFloat(row.avgCost), row.currency, 4)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {isLoading && row.currentPrice === null
                    ? <Skeleton className="h-4 w-20" />
                    : row.currentPrice !== null ? (
                        formatCurrency(parseFloat(row.currentPrice), row.currency, 4)
                      ) : (
                        <span className="text-muted-foreground">N/A</span>
                      )}
                </TableCell>
                <TableCell className="hidden sm:table-cell w-24 p-1">
                  <PriceSparkline data={row.sparklineData} />
                </TableCell>
                <TableCell className={`tabular-nums ${pnlClass}`}>
                  {row.unrealizedPnl !== null ? (
                    formatCurrency(parseFloat(row.unrealizedPnl), row.currency)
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
                <TableCell className="text-right text-muted-foreground text-sm tabular-nums">
                  {isLoading && row.peRatio === null ? <Skeleton className="h-4 w-10 ml-auto" /> : formatKpi(row.peRatio)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground text-sm tabular-nums">
                  {isLoading && row.pbRatio === null ? <Skeleton className="h-4 w-10 ml-auto" /> : formatKpi(row.pbRatio)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground text-sm tabular-nums">
                  {isLoading && row.dividendYield === null
                    ? <Skeleton className="h-4 w-10 ml-auto" />
                    : row.dividendYield !== null
                      ? `${formatKpi(String(parseFloat(row.dividendYield) * 100))}%`
                      : <span className="text-muted-foreground">N/A</span>}
                </TableCell>
                <TableCell className="text-right text-muted-foreground text-sm tabular-nums">
                  {isLoading && row.debtEquity === null ? <Skeleton className="h-4 w-10 ml-auto" /> : formatKpi(row.debtEquity)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground text-sm tabular-nums">
                  {isLoading && row.evEbitda === null ? <Skeleton className="h-4 w-10 ml-auto" /> : formatKpi(row.evEbitda)}
                </TableCell>
              </TableRow>
            );
          })}
          {cashBalance !== '0.00' && (
            <TableRow className="border-t border-border/50">
              <TableCell className="font-medium text-muted-foreground italic">CASH</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className="text-muted-foreground">—</TableCell>
              <TableCell className={parseFloat(cashBalance) < 0 ? 'text-red-500' : ''}>
                {formatCurrency(parseFloat(cashBalance), depotCurrency)}
              </TableCell>
              <TableCell className="hidden sm:table-cell text-muted-foreground">—</TableCell>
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
