"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";

import { DepotFields, depotFieldValues } from "@/components/depot-fields";
import { FormError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api-client";

export default function NewDepotPage() {
  const router = useRouter();
  const [isPublic, setIsPublic] = useState(true);
  const [state, create, pending] = useActionState<{ error?: string; done?: boolean }, FormData>(
    async (_prev, form) => {
      try {
        const values = depotFieldValues(form, isPublic);
        const depot = await api.depots.create({ ...values, currency: values.currency || "EUR" });
        router.push(`/depots/${depot.id}`);
        // Stays disabled while the depot page loads, so it is not created twice
        return { done: true };
      } catch (err) {
        return { error: errorMessage(err, "Failed to create depot") };
      }
    },
    {},
  );
  const busy = pending || state.done === true;

  return (
    <div className="p-4 md:p-6">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>New depot</CardTitle>
          <CardDescription>Create a new depot.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              // Without the automatic reset, a failed attempt keeps the input
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              startTransition(() => create(form));
            }}
            className="space-y-4"
          >
            <FormError message={!pending && state.error} />
            <DepotFields isPublic={isPublic} onIsPublicChange={setIsPublic} disabled={busy} />
            <div className="flex gap-3">
              <Button type="submit" disabled={busy}>
                {busy ? "Creating..." : "Create depot"}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()} disabled={busy}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
