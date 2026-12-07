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
  const [error, create, pending] = useActionState<string | null, FormData>(async (_prev, form) => {
    try {
      const depot = await api.depots.create(depotFieldValues(form, isPublic));
      router.push(`/depots/${depot.id}`);
      return null;
    } catch (err) {
      return errorMessage(err, "Failed to create depot");
    }
  }, null);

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
            <FormError message={error} />
            <DepotFields isPublic={isPublic} onIsPublicChange={setIsPublic} disabled={pending} />
            <div className="flex gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? "Creating..." : "Create depot"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={pending}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
