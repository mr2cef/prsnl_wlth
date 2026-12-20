"use client";

import { format } from "date-fns";
import { RefreshCw } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Money } from "@/components/value";
import { api } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { useLimitedRefresh } from "@/lib/use-limited-refresh";
import { cn } from "@/lib/utils";

export interface DividendRow {
  ticker: string;
  name: string | null;
  exDate: string; // ISO string
  estPayout: string; // Decimal.toFixed(2)
  sharesHeld: string; // e.g. "142"
  amountPerShare: string; // e.g. "1.20"
  currency: string;
  isPast: boolean;
}

export function DividendCalendarTable({ rows }: { rows: DividendRow[] }) {
  const { refresh, pending, nextAt } = useLimitedRefresh(api.dividends.refresh, {
    success: "Dividends refreshed",
    failure: "Could not refresh dividends",
  });

  return (
    <>
      <PageHeader
        title="Dividend calendar"
        actions={
          <Button
            variant="ghost"
            size="icon"
            onClick={refresh}
            disabled={pending || nextAt !== null}
            aria-label="Refresh dividend data"
            title={
              nextAt ? `Next refresh from ${format(nextAt, "HH:mm")}` : "Refresh dividend data"
            }
          >
            <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} />
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No upcoming dividends"
          description="None of your holdings pays a dividend in the next 3 months."
        />
      ) : (
        <div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stock</TableHead>
                <TableHead>Ex-date</TableHead>
                <TableHead className="text-right">Est. payout</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={`${row.ticker}-${row.exDate}`}
                  className={row.isPast ? "opacity-50" : ""}
                >
                  <TableCell>
                    <div className="font-mono text-[13px] font-medium">{row.ticker}</div>
                    {row.name && <div className="text-xs text-muted-foreground">{row.name}</div>}
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDate(row.exDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Money value={row.estPayout} currency={row.currency} />
                    <div className="text-xs text-muted-foreground">
                      {row.sharesHeld} shares ×{" "}
                      <Money value={row.amountPerShare} currency={row.currency} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
