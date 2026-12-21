"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";

import { DepotFields, depotFieldValues } from "@/components/depot-fields";
import { DepotShareManager, type ShareRow } from "@/components/depot-share-manager";
import { FormError, FormSuccess } from "@/components/form-message";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { api, errorMessage } from "@/lib/api-client";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";

export interface DepotSettingsValues {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  isPublic: boolean;
}

/** Owner-only settings of a depot: general fields, sharing and deletion. */
export function DepotSettings({
  depot,
  shares,
}: {
  depot: DepotSettingsValues;
  shares: ShareRow[];
}) {
  const router = useRouter();
  const depotId = depot.id;
  const [isPublic, setIsPublic] = useState(depot.isPublic);

  const [saved, save, isSaving] = useActionState<{ error?: string; success?: string }, FormData>(
    async (_prev, form) => {
      try {
        await api.depots.update(depotId, depotFieldValues(form, isPublic));
        // Reload the server props (header, depot page in the router cache)
        router.refresh();
        return { success: "Depot settings saved" };
      } catch (err) {
        setIsPublic(depot.isPublic);
        return { error: errorMessage(err, "Failed to save") };
      }
    },
    {},
  );
  return (
    <div className="w-full max-w-lg space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Depot settings" description={depot.name} />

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
            <FormError message={saved.error} />
            <FormSuccess message={saved.success} />
            <DepotFields
              defaults={depot}
              isPublic={isPublic}
              onIsPublicChange={setIsPublic}
              disabled={isSaving}
            />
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
          <DepotShareManager depotId={depotId} isPublic={isPublic} initialShares={shares} />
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
          <DeleteDepotButton depotId={depotId} />
        </CardContent>
      </Card>
    </div>
  );
}

/** Deletes after a second click; a failure shows next to the button. */
function DeleteDepotButton({ depotId }: { depotId: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const remove = useAction(async () => {
    try {
      await api.depots.remove(depotId);
    } catch (err) {
      setConfirm(false);
      throw err;
    }
    router.push("/depots");
    // Also drops the deleted depot's pages from the router cache (Back would show them)
    router.refresh();
  }, "Failed to delete depot");
  // After a success the button stays disabled while the page changes
  const isDeleting = remove.pending || remove.done;
  // The first click asks for confirmation
  const handleDelete = () => (confirm ? remove.run() : setConfirm(true));

  return (
    <div className="space-y-2">
      <Button
        variant={confirm ? "destructive" : "outline"}
        className={cn(!confirm && "border-destructive/50 text-destructive")}
        onClick={handleDelete}
        disabled={isDeleting}
      >
        {isDeleting ? "Deleting..." : confirm ? "Click again to confirm delete" : "Delete depot"}
      </Button>
      {confirm && !isDeleting && (
        <p className="text-xs text-muted-foreground">
          Click the button again to permanently delete. This cannot be undone.
        </p>
      )}
      {/* Asking again hides the last failure */}
      <FormError message={confirm ? null : remove.error} />
    </div>
  );
}
