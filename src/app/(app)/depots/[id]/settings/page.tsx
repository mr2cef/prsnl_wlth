"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";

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
import { api, errorMessage, formText, type DepotDto } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export default function DepotSettingsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const depotId = params.id;

  const [settings, setSettings] = useState<DepotDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    api.depots
      .get(depotId)
      .then(setSettings)
      .catch(() => setError("Depot not found or not authorized"))
      .finally(() => setIsLoading(false));
  }, [depotId]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSaving(true);

    const formData = new FormData(event.currentTarget);
    try {
      setSettings(
        await api.depots.update(depotId, {
          name: formText(formData, "name"),
          description: formText(formData, "description") || null,
          isPublic: settings?.isPublic ?? false,
          currency: formText(formData, "currency"),
        }),
      );
      setSuccess("Depot settings saved");
    } catch (err) {
      setError(errorMessage(err, "Failed to save"));
    }
    setIsSaving(false);
  }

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
      setError("Failed to delete depot");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (isLoading) {
    return <div className="p-4 text-muted-foreground md:p-6">Loading settings...</div>;
  }

  if (!settings) {
    return (
      <div className="p-4 md:p-6">
        <p className="text-destructive">{error ?? "Depot not found"}</p>
        <Button className="mt-4" variant="outline" onClick={() => router.back()}>
          Go back
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Depot settings" description={settings.name} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <FormError message={error} />
            <FormSuccess message={success} />
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={settings.name} required maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={settings.description ?? ""}
                rows={3}
                maxLength={500}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Base currency</Label>
              <Input
                id="currency"
                name="currency"
                defaultValue={settings.currency}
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
              <Switch
                id="isPublic"
                checked={settings.isPublic}
                onCheckedChange={(checked) =>
                  setSettings((prev) => (prev ? { ...prev, isPublic: checked } : prev))
                }
              />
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
          <DepotShareManager depotId={depotId} isPublic={settings.isPublic} />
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
