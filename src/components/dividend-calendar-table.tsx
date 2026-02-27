"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface DividendRow {
  ticker: string;
  name: string | null;
  exDate: string; // ISO string
  estPayout: string; // formatted total payout
  sharesHeld: string; // e.g. "142"
  amountPerShare: string; // e.g. "1.20"
  currency: string;
  isPast: boolean;
}

export function DividendCalendarTable({ rows }: { rows: DividendRow[] }) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await fetch("/api/dividends/refresh", { method: "POST" });
      router.refresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dividend Calendar</h1>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Refresh dividend data"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-center text-muted-foreground py-12">
          No upcoming dividends in the next 3 months.
        </p>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stock</TableHead>
                <TableHead>Ex-Date</TableHead>
                <TableHead className="text-right">Est. Payout</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={`${row.ticker}-${row.exDate}`}
                  className={row.isPast ? "opacity-50" : ""}
                >
                  <TableCell
                    className={
                      row.isPast ? "text-muted-foreground" : "font-medium"
                    }
                  >
                    <div>{row.ticker}</div>
                    {row.name && (
                      <div className="text-xs text-muted-foreground">
                        {row.name}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {format(new Date(row.exDate), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div>
                      {row.currency} {row.estPayout}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      &times;{row.sharesHeld} shares @ {row.currency}{" "}
                      {row.amountPerShare}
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
