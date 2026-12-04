import { Globe, Lock, Users } from "lucide-react";
import Link from "next/link";

import { MarketValueSparkline } from "@/components/market-value-sparkline";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance";
import { cn } from "@/lib/utils";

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
  marketValue?: number | null; // null = no data (empty depot)
  pnlPct?: number | null; // null = no data (empty depot)
  sparklineData?: ChartPoint[]; // empty array or undefined = hide sparkline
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
  return (
    <Link href={`/depots/${id}`} className="block">
      <Card
        className={cn(
          "h-full cursor-pointer transition-colors hover:bg-accent/30",
          !isOwner && isPublic && "border-l-4 border-l-blue-500/50",
          !isOwner && isShared && "border-l-4 border-l-amber-500/50",
        )}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base leading-snug">{name}</CardTitle>
            <Badge
              variant={isPublic ? "outline" : "secondary"}
              className="flex shrink-0 items-center gap-1 text-xs"
            >
              {isPublic ? (
                <>
                  <Globe className="h-3 w-3" /> Public
                </>
              ) : isShared ? (
                <>
                  <Users className="h-3 w-3" /> Shared
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Private
                </>
              )}
            </Badge>
          </div>
          {!isOwner && ownerName && <p className="text-xs text-muted-foreground">by {ownerName}</p>}
        </CardHeader>
        <CardContent>
          {description && (
            <CardDescription className="mb-2 line-clamp-2">{description}</CardDescription>
          )}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{currency}</span>
            <span>
              {transactionCount} transaction{transactionCount !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Market value and P&L% — only when props provided (dashboard context) */}
          {(marketValue !== undefined || pnlPct !== undefined) && (
            <div className="mt-2 flex items-center gap-3 text-xs">
              <span className="font-medium text-foreground tabular-nums">
                {marketValue != null ? formatCurrency(marketValue, currency) : "—"}
              </span>
              <span
                className={`font-medium tabular-nums ${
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
            <div className="-mx-1 mt-2">
              <MarketValueSparkline data={sparklineData} />
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
