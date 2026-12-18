"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Sparkline } from "@/components/sparkline";
import { Tag } from "@/components/tag";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Money } from "@/components/value";
import { TagBadge, TagEditor, TagFilter } from "@/components/watchlist-tags";
import { api, toastError, type TagDto } from "@/lib/api-client";
import { formatKpi, formatYield } from "@/lib/format-kpi";

export interface WatchlistRow {
  id: string;
  ticker: string;
  name: string | null;
  tags: TagDto[];
  currentPrice: string | null;
  currency: string | null;
  peRatio: string | null; // toFixed(2) or null
  dividendYield: string | null; // toFixed(6) or null — display layer x100 for %
  kpisLoading?: boolean; // true while POST cache warm is in progress for this row
  sparklineData: Array<{ close: number }>; // empty array = no history
}

interface WatchlistTableProps {
  rows: WatchlistRow[];
  allTags: TagDto[];
  ownedTickers: string[];
  onRemove: (id: string) => void;
  onTagsUpdated: (entryId: string, tags: TagDto[]) => void;
  onTagCreated: (tag: TagDto) => void;
}

export function WatchlistTable({
  rows,
  allTags,
  ownedTickers,
  onRemove,
  onTagsUpdated,
  onTagCreated,
}: WatchlistTableProps) {
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

  async function handleRemove(id: string) {
    try {
      await api.watchlist.remove(id);
      onRemove(id);
    } catch (err) {
      toastError(err, "Could not remove the entry");
    }
  }

  const visibleRows =
    selectedTagIds.size === 0
      ? rows
      : rows.filter((r) => [...selectedTagIds].every((tid) => r.tags.some((t) => t.id === tid)));

  return (
    <div className="space-y-4">
      <TagFilter tags={allTags} selected={selectedTagIds} onChange={setSelectedTagIds} />

      <div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticker</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="hidden w-24 sm:table-cell">
                <span className="sr-only">30-day trend</span>
              </TableHead>
              <TableHead className="text-right">P/E</TableHead>
              <TableHead className="text-right">Div yield</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No entries match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              visibleRows.map((row) => {
                const visibleTags = row.tags.slice(0, 3);
                const hiddenCount = row.tags.length - visibleTags.length;
                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/stocks/${row.ticker}`}
                          className="font-mono text-[13px] font-medium hover:underline"
                        >
                          {row.ticker}
                        </Link>
                        {ownedTickers.includes(row.ticker) && <Tag>In depot</Tag>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{row.name ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {visibleTags.map((tag) => (
                          <TagBadge key={tag.id} tag={tag} />
                        ))}
                        {hiddenCount > 0 && (
                          <span className="text-xs text-muted-foreground">+{hiddenCount}</span>
                        )}
                        <TagEditor
                          entryId={row.id}
                          entryTags={row.tags}
                          allTags={allTags}
                          onTagsUpdated={onTagsUpdated}
                          onTagCreated={onTagCreated}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.kpisLoading && row.currentPrice === null ? (
                        <Skeleton className="ml-auto h-4 w-12" />
                      ) : (
                        <Money value={row.currentPrice} currency={row.currency} />
                      )}
                    </TableCell>
                    <TableCell className="hidden w-24 p-1 sm:table-cell">
                      <Sparkline values={row.sparklineData.map((p) => p.close)} colored />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {row.kpisLoading && row.peRatio === null ? (
                        <Skeleton className="ml-auto h-4 w-10" />
                      ) : (
                        formatKpi(row.peRatio)
                      )}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {row.kpisLoading && row.dividendYield === null ? (
                        <Skeleton className="ml-auto h-4 w-10" />
                      ) : row.dividendYield !== null ? (
                        formatYield(row.dividendYield)
                      ) : (
                        "N/A"
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRemove(row.id)}
                      >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Remove {row.ticker}</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
