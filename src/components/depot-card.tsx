import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Lock, Users } from "lucide-react";
import { MarketValueSparkline } from "@/components/market-value-sparkline";
import type { ChartPoint } from "@/lib/performance";

interface DepotCardProps {
  id: string;
  name: string;
  description?: string | null;
  isPublic: boolean;
  currency: string;
  ownerName?: string | null;
  isOwner: boolean;
  isShared?: boolean;
  transactionCount?: number;
  // New optional props for portfolio dashboard:
  marketValue?: number | null;       // null = no data (empty depot)
  pnlPct?: number | null;            // null = no data (empty depot)
  sparklineData?: ChartPoint[];      // empty array or undefined = hide sparkline
}

export function DepotCard({
  id,
  name,
  description,
  isPublic,
  currency,
  ownerName,
  isOwner,
  isShared = false,
  transactionCount = 0,
  marketValue,
  pnlPct,
  sparklineData,
}: DepotCardProps) {
  function formatCurrencyValue(value: number): string {
    return new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  function formatPercent(value: number): string {
    return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
  }

  return (
    <Link href={`/depots/${id}`} className="block">
      <Card className="hover:bg-accent/30 transition-colors cursor-pointer h-full">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base leading-snug">{name}</CardTitle>
            <Badge
              variant={isPublic ? "outline" : "secondary"}
              className="shrink-0 flex items-center gap-1 text-xs"
            >
              {isPublic ? (
                <><Globe className="h-3 w-3" /> Public</>
              ) : isShared ? (
                <><Users className="h-3 w-3" /> Shared</>
              ) : (
                <><Lock className="h-3 w-3" /> Private</>
              )}
            </Badge>
          </div>
          {!isOwner && ownerName && (
            <p className="text-xs text-muted-foreground">by {ownerName}</p>
          )}
        </CardHeader>
        <CardContent>
          {description && (
            <CardDescription className="line-clamp-2 mb-2">{description}</CardDescription>
          )}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{currency}</span>
            <span>{transactionCount} transaction{transactionCount !== 1 ? "s" : ""}</span>
          </div>

          {/* Market value and P&L% — only when props provided (dashboard context) */}
          {(marketValue !== undefined || pnlPct !== undefined) && (
            <div className="flex items-center gap-3 text-xs mt-2">
              <span className="text-foreground font-medium tabular-nums">
                {marketValue != null ? formatCurrencyValue(marketValue) : "—"}
              </span>
              <span
                className={`tabular-nums font-medium ${
                  pnlPct != null
                    ? pnlPct >= 0
                      ? "text-green-500"
                      : "text-red-500"
                    : "text-muted-foreground"
                }`}
              >
                {pnlPct != null ? formatPercent(pnlPct) : "—"}
              </span>
            </div>
          )}

          {/* Market value sparkline — full width at bottom of card */}
          {sparklineData && sparklineData.length > 0 && (
            <div className="mt-2 -mx-1">
              <MarketValueSparkline data={sparklineData} />
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
