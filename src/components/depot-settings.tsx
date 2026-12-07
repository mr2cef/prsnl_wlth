"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";

import { DepotShareManager } from "@/components/depot-share-manager";
import { FormError, FormSuccess } from "@/components/form-message";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, formText } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export interface DepotSettingsValues {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  isPublic: boolean;
}

/** Owner-only settings of a depot: general fields, sharing and deletion. */
export function DepotSettings({ depot }: { depot: DepotSettingsValues }) {
  const router = useRouter();
  const depotId = depot.id;
  const [name, setName] = useState(depot.name);
  const [isPublic, setIsPublic] = useState(depot.isPublic);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [saved, save, isSaving] = useActionState<{ error?: string; success?: string }, FormData>(
    async (_prev, form) => {
      try {
        const updated = await api.depots.update(depotId, {
          name: formText(form, "name"),
          description: formText(form, "description") || null,
          isPublic,
          currency: formText(form, "currency"),
        });
        setName(updated.name);
        return { success: "Depot settings saved" };
      } catch (err) {
        return { error: errorMessage(err, "Failed to save") };
      }
    },
    {},
  );
  const error = deleteError ?? saved.error;

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsDeleting(true);
    try {
      await api.depots.remove(depotId);
      router.push("/depots");
      router.refresh();
    } catch {
      setDeleteError("Failed to delete depot");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="w-full max-w-lg space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Depot settings" description={name} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              // Without the automatic reset, the saved values stay in the fields
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              startTransition(() => save(form));
            }}
            className="space-y-4"
          >
            <FormError message={error} />
            <FormSuccess message={saved.success} />
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={depot.name} required maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={depot.description ?? ""}
                rows={3}
                maxLength={500}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Base currency</Label>
              <Input
                id="currency"
                name="currency"
                defaultValue={depot.currency}
                maxLength={3}
                className="w-24"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="isPublic">Public depot</Label>
                <p className="text-xs text-muted-foreground">
                  Other logged-in users can view this depot (read-only)
                </p>
              </div>
              <Switch id="isPublic" checked={isPublic} onCheckedChange={setIsPublic} />
            </div>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sharing</CardTitle>
          <CardDescription>
            Grant specific users access to this private depot. Depot settings and sharing can only
            be managed by the owner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DepotShareManager depotId={depotId} isPublic={isPublic} />
        </CardContent>
      </Card>

      <Separator />

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Danger zone</CardTitle>
          <CardDescription>
            Permanently delete this depot and all its transactions. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant={confirmDelete ? "destructive" : "outline"}
            className={cn(!confirmDelete && "border-destructive/50 text-destructive")}
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting
              ? "Deleting..."
              : confirmDelete
                ? "Click again to confirm delete"
                : "Delete depot"}
          </Button>
          {confirmDelete && !isDeleting && (
            <p className="mt-2 text-xs text-muted-foreground">
              Click the button again to permanently delete. This cannot be undone.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
