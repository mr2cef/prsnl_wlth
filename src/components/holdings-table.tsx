'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface HoldingRow {
  ticker: string;
  quantity: string;         // serialized from Decimal.toFixed(6)
  avgCost: string;          // Decimal.toFixed(4)
  totalCost: string;        // Decimal.toFixed(2)
  currentPrice: string | null;
  unrealizedPnl: string | null;
  unrealizedPnlPct: string | null;
  currency: string;
}

interface HoldingsTableProps {
  holdings: HoldingRow[];
}

/** Strip trailing zeros from a fixed-decimal string e.g. "10.000000" -> "10" */
function stripTrailingZeros(value: string): string {
  if (!value.includes('.')) return value;
  return value.replace(/\.?0+$/, '');
}

export function HoldingsTable({ holdings }: HoldingsTableProps) {
  if (holdings.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground text-sm">
          No holdings yet. Add your first transaction above.
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Ticker</TableHead>
          <TableHead>Qty</TableHead>
          <TableHead>Avg Cost</TableHead>
          <TableHead>Current Price</TableHead>
          <TableHead>Unrealized P&amp;L</TableHead>
          <TableHead>P&amp;L %</TableHead>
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
              <TableCell className="font-medium">{row.ticker}</TableCell>
              <TableCell>{stripTrailingZeros(row.quantity)}</TableCell>
              <TableCell>
                {row.avgCost}{' '}
                <span className="text-muted-foreground text-xs">{row.currency}</span>
              </TableCell>
              <TableCell>
                {row.currentPrice !== null ? (
                  <>
                    {row.currentPrice}{' '}
                    <span className="text-muted-foreground text-xs">{row.currency}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                )}
              </TableCell>
              <TableCell className={pnlClass}>
                {row.unrealizedPnl !== null ? (
                  <>
                    {row.unrealizedPnl}{' '}
                    <span className="text-xs">{row.currency}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                )}
              </TableCell>
              <TableCell className={pnlClass}>
                {row.unrealizedPnlPct !== null ? (
                  <>{row.unrealizedPnlPct}%</>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
