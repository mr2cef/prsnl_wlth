"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { X, Tag, Plus } from "lucide-react";
import { formatKpi } from "@/lib/format-kpi";

export interface WatchlistRow {
  id: string;
  ticker: string;
  name: string | null;
  tags: Array<{ id: string; name: string }>;
  currentPrice: string | null;   // serialized number string or null
  currency: string | null;
  peRatio: string | null;        // toFixed(2) or null
  dividendYield: string | null;  // toFixed(6) or null — display layer ×100 for %
}

interface WatchlistTableProps {
  rows: WatchlistRow[];
  allTags: Array<{ id: string; name: string }>;
}

interface TagEditorProps {
  entryId: string;
  entryTags: Array<{ id: string; name: string }>;
  allTags: Array<{ id: string; name: string }>;
  onTagsUpdated: (entryId: string, newTags: Array<{ id: string; name: string }>) => void;
  onTagCreated: (tag: { id: string; name: string }) => void;
}

function TagEditor({ entryId, entryTags, allTags, onTagsUpdated, onTagCreated }: TagEditorProps) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(entryTags.map((t) => t.id))
  );
  const [newTagName, setNewTagName] = useState("");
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
      body: JSON.stringify({ name }),
    });
    setCreating(false);
    if (res.ok) {
      const tag = await res.json() as { id: string; name: string };
      onTagCreated(tag);
      setSelectedIds((prev) => new Set([...prev, tag.id]));
      setNewTagName("");
    }
  }

  function toggleTag(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  // Reset state when dropdown opens
  function handleOpenChange(isOpen: boolean) {
    if (isOpen) {
      setSelectedIds(new Set(entryTags.map((t) => t.id)));
      setNewTagName("");
    }
    setOpen(isOpen);
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 ml-1">
          <Tag className="h-3 w-3" />
          <span className="sr-only">Edit tags</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56 p-2"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <p className="text-xs font-medium text-muted-foreground mb-2 px-1">Assign tags</p>
        <div className="space-y-1 max-h-40 overflow-y-auto mb-2">
          {allTags.length === 0 && (
            <p className="text-xs text-muted-foreground px-1">No tags yet. Create one below.</p>
          )}
          {allTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => toggleTag(tag.id)}
              className="flex items-center gap-2 w-full text-left px-1 py-1 rounded hover:bg-accent text-sm"
            >
              <span
                className={`inline-block w-3 h-3 rounded-sm border flex-shrink-0 ${
                  selectedIds.has(tag.id)
                    ? "bg-primary border-primary"
                    : "border-muted-foreground"
                }`}
              />
              <span>{tag.name}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1 mb-2">
          <Input
            placeholder="New tag..."
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleCreateTag();
              }
            }}
            className="h-7 text-xs"
          />
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2"
            onClick={handleCreateTag}
            disabled={!newTagName.trim() || creating}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <Button
          size="sm"
          className="w-full h-7"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function WatchlistTable({ rows: initialRows, allTags: initialAllTags }: WatchlistTableProps) {
  const router = useRouter();
  const [rows, setRows] = useState<WatchlistRow[]>(initialRows);
  const [allTags, setAllTags] = useState(initialAllTags);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

  function toggleTag(id: string) {
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const visibleRows =
    selectedTagIds.size === 0
      ? rows
      : rows.filter((r) =>
          [...selectedTagIds].every((tid) => r.tags.some((t) => t.id === tid))
        );

  async function handleRemove(id: string) {
    const res = await fetch(`/api/watchlist/entries/${id}`, { method: "DELETE" });
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.id !== id));
    }
  }

  function handleTagsUpdated(entryId: string, newTags: Array<{ id: string; name: string }>) {
    setRows((prev) =>
      prev.map((r) => (r.id === entryId ? { ...r, tags: newTags } : r))
    );
  }

  function handleTagCreated(tag: { id: string; name: string }) {
    setAllTags((prev) => {
      if (prev.some((t) => t.id === tag.id)) return prev;
      return [...prev, tag].sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  if (rows.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground mb-4">
          Your watchlist is empty. Add a stock to get started.
        </p>
        <Button onClick={() => router.refresh()} variant="outline">
          Refresh
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Tag filter strip */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground font-medium">Filter:</span>
          {allTags.map((tag) => (
            <Badge
              key={tag.id}
              variant={selectedTagIds.has(tag.id) ? "default" : "outline"}
              className="cursor-pointer select-none"
              onClick={() => toggleTag(tag.id)}
            >
              {tag.name}
            </Badge>
          ))}
          {selectedTagIds.size > 0 && (
            <span className="text-xs text-muted-foreground ml-1">
              Showing entries matching all selected tags
            </span>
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
              <TableHead className="text-right">P/E</TableHead>
              <TableHead className="text-right">Div Yield</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No entries match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              visibleRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="font-bold">{row.ticker}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.name ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      {row.tags.map((tag) => (
                        <Badge key={tag.id} variant="secondary" className="text-xs">
                          {tag.name}
                        </Badge>
                      ))}
                      <TagEditor
                        entryId={row.id}
                        entryTags={row.tags}
                        allTags={allTags}
                        onTagsUpdated={handleTagsUpdated}
                        onTagCreated={handleTagCreated}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {row.currentPrice
                      ? `${row.currentPrice} ${row.currency ?? ""}`.trim()
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatKpi(row.peRatio)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {row.dividendYield !== null
                      ? `${(parseFloat(row.dividendYield) * 100).toFixed(2)}%`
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
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
