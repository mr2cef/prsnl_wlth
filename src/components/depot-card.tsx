import { Globe, Lock, Users } from "lucide-react";

import { AppLink } from "@/components/app-link";
import { Sparkline } from "@/components/sparkline";
import { Tag } from "@/components/tag";
import { Money, Percent } from "@/components/value";
import { formatUnvalued } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance-timeline";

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
  /** Dashboard only; null = no data (empty depot). */
  marketValue?: number | null;
  pnlPct?: number | null;
  /** Holdings left out of the market value (no price or FX rate). */
  excluded?: string[];
  /** Dashboard only; empty or missing hides the sparkline. */
  sparklineData?: ChartPoint[];
}

/** Public, shared with the viewer, or private. */
export function DepotVisibility({ isPublic, isShared }: { isPublic: boolean; isShared: boolean }) {
  const [Icon, label] = isPublic
    ? [Globe, "Public"]
    : isShared
      ? [Users, "Shared"]
      : [Lock, "Private"];
  return (
    <Tag className="shrink-0">
      <Icon className="h-3 w-3" aria-hidden />
      {label}
    </Tag>
  );
}

/** The only card in the app: one depot you can open. */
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
  excluded = [],
  sparklineData,
}: DepotCardProps) {
  const excludedNote = formatUnvalued(excluded, "excluded");
  const showValue = marketValue !== undefined || pnlPct !== undefined;
  return (
    <AppLink
      href={`/depots/${id}`}
      className="flex h-full flex-col gap-2 rounded-lg border bg-card px-4 py-3.5 transition-colors outline-none hover:border-border-strong focus-visible:border-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate leading-snug font-semibold">{name}</h3>
          <p className="text-xs text-muted-foreground">
            {!isOwner && ownerName ? `by ${ownerName} · ` : ""}
            {currency} · {transactionCount} transaction{transactionCount !== 1 ? "s" : ""}
          </p>
        </div>
        <DepotVisibility isPublic={isPublic} isShared={isShared} />
      </div>

      {description && <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>}

      {showValue && (
        <div className="mt-auto flex items-baseline justify-between gap-3 pt-1">
          <Money value={marketValue} currency={currency} compact className="text-xl font-medium" />
          <Percent value={pnlPct} colored className="text-sm" />
        </div>
      )}
      {showValue && excludedNote && <p className="-mt-1 text-xs text-warn">{excludedNote}</p>}

      {sparklineData && sparklineData.length > 0 && (
        <Sparkline values={sparklineData.map((p) => p.totalDepotValue)} height={36} />
      )}
    </AppLink>
  );
}
