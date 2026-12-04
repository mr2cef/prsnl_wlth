"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";

import { DepotShareManager } from "@/components/depot-share-manager";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface DepotSettings {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  currency: string;
}

export default function DepotSettingsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const depotId = params.id;

  const [settings, setSettings] = useState<DepotSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    fetch(`/api/depots/${depotId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Depot not found or not authorized");
        return r.json();
      })
      .then((data: DepotSettings) => {
        setSettings(data);
        setIsLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setIsLoading(false);
      });
  }, [depotId]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSaving(true);

    const formData = new FormData(event.currentTarget);
    const response = await fetch(`/api/depots/${depotId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        description: formData.get("description") || null,
        isPublic: settings?.isPublic ?? false,
        currency: formData.get("currency"),
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Failed to save");
    } else {
      const updated = await response.json();
      setSettings(updated);
      setSuccess("Depot settings saved");
    }
    setIsSaving(false);
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsDeleting(true);
    const response = await fetch(`/api/depots/${depotId}`, { method: "DELETE" });

    if (response.ok) {
      router.push("/depots");
      router.refresh();
    } else {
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
          Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg space-y-4 p-4 md:space-y-6 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Depot Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">{settings.name}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/20 bg-destructive/10 px-4 py-3">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}
            {success && (
              <div className="rounded-md border border-green-500/20 bg-green-500/10 px-4 py-3">
                <p className="text-sm text-green-500">{success}</p>
              </div>
            )}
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
              <Label htmlFor="currency">Base Currency</Label>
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
              {isSaving ? "Saving..." : "Save Changes"}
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
          <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          <CardDescription>
            Permanently delete this depot and all its transactions. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting
              ? "Deleting..."
              : confirmDelete
                ? "Click again to confirm delete"
                : "Delete Depot"}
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
