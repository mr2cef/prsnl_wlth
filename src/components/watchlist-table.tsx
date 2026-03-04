"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { X, Tag, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatKpi } from "@/lib/format-kpi";
import { TAG_COLORS, getTagColor } from "@/lib/tag-colors";
import { Skeleton } from "@/components/ui/skeleton";
import { PriceSparkline } from "@/components/price-sparkline";

export interface WatchlistRow {
  id: string;
  ticker: string;
  name: string | null;
  tags: Array<{ id: string; name: string; color: string | null }>;
  currentPrice: string | null;
  currency: string | null;
  peRatio: string | null;        // toFixed(2) or null
  dividendYield: string | null;  // toFixed(6) or null — display layer x100 for %
  kpisLoading?: boolean; // true while POST cache warm is in progress for this row
  sparklineData: Array<{ close: number }>; // empty array = no history; renders — in PriceSparkline
}

interface WatchlistTableProps {
  rows: WatchlistRow[];
  allTags: Array<{ id: string; name: string; color: string | null }>;
  ownedTickers: string[];
  onRemove: (id: string) => void;
  onTagsUpdated: (entryId: string, newTags: Array<{ id: string; name: string; color: string | null }>) => void;
  onTagCreated: (tag: { id: string; name: string; color: string | null }) => void;
}

function TagBadge({ tag }: { tag: { name: string; color: string | null } }) {
  const c = getTagColor(tag.color);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${c.bg} ${c.text}`}>
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {tag.name}
    </span>
  );
}

interface TagEditorProps {
  entryId: string;
  entryTags: Array<{ id: string; name: string; color: string | null }>;
  allTags: Array<{ id: string; name: string; color: string | null }>;
  onTagsUpdated: (entryId: string, newTags: Array<{ id: string; name: string; color: string | null }>) => void;
  onTagCreated: (tag: { id: string; name: string; color: string | null }) => void;
}

function TagEditor({ entryId, entryTags, allTags, onTagsUpdated, onTagCreated }: TagEditorProps) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(entryTags.map((t) => t.id)));
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState<string>("gray");
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);

  async function handleSave() {
    setSaving(true);
    const res = await fetch(`/api/watchlist/entries/${entryId}/tags`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: [...selectedIds] }),
    });
    setSaving(false);
    if (res.ok) {
      const updatedTags = allTags.filter((t) => selectedIds.has(t.id));
      onTagsUpdated(entryId, updatedTags);
      setOpen(false);
    }
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    if (!name) return;
    setCreating(true);
    const res = await fetch("/api/watchlist/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, color: newTagColor }),
    });
    setCreating(false);
    if (res.ok) {
      const tag = await res.json() as { id: string; name: string; color: string | null };
      onTagCreated(tag);
      setSelectedIds((prev) => new Set([...prev, tag.id]));
      setNewTagName("");
      setNewTagColor("gray");
    }
  }

  function toggleTag(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleOpenChange(isOpen: boolean) {
    if (isOpen) {
      setSelectedIds(new Set(entryTags.map((t) => t.id)));
      setNewTagName("");
      setNewTagColor("gray");
    }
    setOpen(isOpen);
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 ml-1 flex-shrink-0">
          <Tag className="h-3 w-3" />
          <span className="sr-only">Edit tags</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-60 p-2"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <p className="text-xs font-medium text-muted-foreground mb-2 px-1">Assign tags</p>
        <div className="space-y-1 max-h-36 overflow-y-auto mb-2">
          {allTags.length === 0 && (
            <p className="text-xs text-muted-foreground px-1">No tags yet. Create one below.</p>
          )}
          {allTags.map((tag) => {
            const c = getTagColor(tag.color);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className="flex items-center gap-2 w-full text-left px-1 py-1 rounded hover:bg-accent text-sm"
              >
                <span
                  className={`inline-block w-3 h-3 rounded-sm border flex-shrink-0 ${
                    selectedIds.has(tag.id) ? `${c.dot} border-transparent` : "border-muted-foreground"
                  }`}
                />
                <span className={`flex-1 ${selectedIds.has(tag.id) ? "font-medium" : ""}`}>{tag.name}</span>
                <span className={`inline-block h-2 w-2 rounded-full ${c.dot} opacity-60`} />
              </button>
            );
          })}
        </div>

        <div className="border-t pt-2 mb-2">
          <p className="text-xs font-medium text-muted-foreground mb-1.5 px-1">New tag</p>
          <div className="flex gap-1 mb-2 px-1">
            {TAG_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                title={c.label}
                onClick={() => setNewTagColor(c.key)}
                className={`h-4 w-4 rounded-full ${c.dot} ring-offset-1 transition-all ${
                  newTagColor === c.key ? "ring-2 ring-foreground" : "opacity-60 hover:opacity-100"
                }`}
              />
            ))}
          </div>
          <div className="flex gap-1">
            <Input
              placeholder="Tag name..."
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); handleCreateTag(); }
              }}
              className="h-7 text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 flex-shrink-0"
              onClick={handleCreateTag}
              disabled={!newTagName.trim() || creating}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <Button size="sm" className="w-full h-7" onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function WatchlistTable({ rows, allTags, ownedTickers, onRemove, onTagsUpdated, onTagCreated }: WatchlistTableProps) {
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

  function toggleFilter(id: string) {
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleRemove(id: string) {
    const res = await fetch(`/api/watchlist/entries/${id}`, { method: "DELETE" });
    if (res.ok) onRemove(id);
  }

  const visibleRows =
    selectedTagIds.size === 0
      ? rows
      : rows.filter((r) => [...selectedTagIds].every((tid) => r.tags.some((t) => t.id === tid)));

  if (rows.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Your watchlist is empty. Add a stock to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground font-medium">Filter:</span>
          {allTags.map((tag) => {
            const c = getTagColor(tag.color);
            const active = selectedTagIds.has(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleFilter(tag.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border transition-all ${
                  active
                    ? `${c.bg} ${c.text} border-transparent shadow-sm`
                    : "bg-background text-muted-foreground border-border hover:border-foreground/30"
                }`}
              >
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${c.dot}`} />
                {tag.name}
              </button>
            );
          })}
          {selectedTagIds.size > 0 && (
            <button
              type="button"
              onClick={() => setSelectedTagIds(new Set())}
              className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ticker</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="hidden sm:table-cell w-24">Trend</TableHead>
              <TableHead className="text-right">P/E</TableHead>
              <TableHead className="text-right">Div Yield</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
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
                        <Link href={`/stocks/${row.ticker}`} className="font-bold hover:underline hover:text-primary">
                          {row.ticker}
                        </Link>
                        {ownedTickers.includes(row.ticker) && (
                          <Badge variant="secondary" className="text-xs">In Depot</Badge>
                        )}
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
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {row.kpisLoading && row.currentPrice === null
                        ? <Skeleton className="h-4 w-12 ml-auto" />
                        : row.currentPrice ? `${row.currentPrice} ${row.currency ?? ""}`.trim() : "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell w-24 p-1">
                      <PriceSparkline data={row.sparklineData} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {row.kpisLoading && row.peRatio === null
                        ? <Skeleton className="h-4 w-10 ml-auto" />
                        : formatKpi(row.peRatio)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {row.kpisLoading && row.dividendYield === null
                        ? <Skeleton className="h-4 w-10 ml-auto" />
                        : row.dividendYield !== null
                          ? `${formatKpi(String(parseFloat(row.dividendYield) * 100))}%`
                          : "N/A"}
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
