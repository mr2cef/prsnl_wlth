"use client";

import { Plus, Tag as TagIcon } from "lucide-react";
import { useState } from "react";

import { Tag } from "@/components/tag";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { api, toastError, type TagDto } from "@/lib/api-client";
import { TAG_COLORS, getTagColor } from "@/lib/tag-colors";
import { cn, toggled } from "@/lib/utils";

function TagDot({ color }: { color: string | null }) {
  return (
    <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${getTagColor(color).dot}`} />
  );
}

export function TagBadge({ tag }: { tag: Pick<TagDto, "name" | "color"> }) {
  return (
    <Tag>
      <TagDot color={tag.color} />
      {tag.name}
    </Tag>
  );
}

interface TagEditorProps {
  entryId: string;
  entryTags: TagDto[];
  allTags: TagDto[];
  onTagsUpdated: (entryId: string, tags: TagDto[]) => void;
  onTagCreated: (tag: TagDto) => void;
}

export function TagEditor({
  entryId,
  entryTags,
  allTags,
  onTagsUpdated,
  onTagCreated,
}: TagEditorProps) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(entryTags.map((t) => t.id)));
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState<string>("gray");
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.watchlist.setTags(entryId, [...selectedIds]);
      onTagsUpdated(
        entryId,
        allTags.filter((t) => selectedIds.has(t.id)),
      );
      setOpen(false);
    } catch (err) {
      // The dialog stays open, so the user can try again
      toastError(err, "Could not save tags");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTag() {
    const name = newTagName.trim();
    // Enter can fire again while the first request runs
    if (!name || creating) return;
    setCreating(true);
    try {
      const tag = await api.watchlist.createTag({ name, color: newTagColor });
      onTagCreated(tag);
      setSelectedIds((prev) => new Set([...prev, tag.id]));
      setNewTagName("");
      setNewTagColor("gray");
    } catch (err) {
      toastError(err, "Could not create the tag");
    } finally {
      setCreating(false);
    }
  }

  const toggleTag = (id: string) => setSelectedIds((prev) => toggled(prev, id));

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
        <Button variant="ghost" size="sm" className="ml-1 h-6 w-6 flex-shrink-0 p-0">
          <TagIcon className="h-3 w-3" />
          <span className="sr-only">Edit tags</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-60 p-2"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Assign tags</p>
        <div className="mb-2 max-h-36 space-y-1 overflow-y-auto">
          {allTags.length === 0 && (
            <p className="px-1 text-xs text-muted-foreground">No tags yet. Create one below.</p>
          )}
          {allTags.map((tag) => {
            const c = getTagColor(tag.color);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className="flex w-full items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-accent"
              >
                <span
                  className={`inline-block h-3 w-3 flex-shrink-0 rounded-sm border ${
                    selectedIds.has(tag.id)
                      ? `${c.dot} border-transparent`
                      : "border-muted-foreground"
                  }`}
                />
                <span className={`flex-1 ${selectedIds.has(tag.id) ? "font-medium" : ""}`}>
                  {tag.name}
                </span>
                <TagDot color={tag.color} />
              </button>
            );
          })}
        </div>

        <div className="mb-2 border-t pt-2">
          <p className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">New tag</p>
          <div className="mb-2 flex gap-1 px-1">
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
              className="h-7 flex-shrink-0 px-2"
              onClick={handleCreateTag}
              disabled={!newTagName.trim() || creating}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <Button size="sm" className="h-7 w-full" onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Tag chips that filter the watchlist; an entry must carry every selected tag. */
export function TagFilter({
  tags,
  selected,
  onChange,
}: {
  tags: TagDto[];
  selected: Set<string>;
  onChange: React.Dispatch<React.SetStateAction<Set<string>>>;
}) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground">Filter:</span>
      {tags.map((tag) => {
        const active = selected.has(tag.id);
        return (
          <button
            key={tag.id}
            type="button"
            onClick={() => onChange((prev) => toggled(prev, tag.id))}
            aria-pressed={active}
            className={cn(
              "inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 text-xs font-medium transition-colors",
              active
                ? "border-foreground/40 bg-secondary text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <TagDot color={tag.color} />
            {tag.name}
          </button>
        );
      })}
      {selected.size > 0 && (
        <button
          type="button"
          onClick={() => onChange(new Set())}
          className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Clear
        </button>
      )}
    </div>
  );
}
