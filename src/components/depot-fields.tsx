"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formText } from "@/lib/api-client";

interface DepotFieldsProps {
  defaults?: { name: string; description: string | null; currency: string };
  isPublic: boolean;
  onIsPublicChange: (isPublic: boolean) => void;
  disabled?: boolean;
}

/** Name, description, currency and visibility of a depot, for creating and editing. */
export function DepotFields({ defaults, isPublic, onIsPublicChange, disabled }: DepotFieldsProps) {
  const id = useId();
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          id={`${id}-name`}
          name="name"
          defaultValue={defaults?.name}
          placeholder="Long-term holdings"
          required
          maxLength={100}
          disabled={disabled}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-description`}>Description (optional)</Label>
        <Textarea
          id={`${id}-description`}
          name="description"
          defaultValue={defaults?.description ?? ""}
          placeholder="What's this depot for?"
          rows={3}
          maxLength={500}
          disabled={disabled}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-currency`}>Base currency</Label>
        <Input
          id={`${id}-currency`}
          name="currency"
          defaultValue={defaults?.currency ?? "EUR"}
          placeholder="EUR"
          maxLength={3}
          className="w-24"
          disabled={disabled}
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor={`${id}-isPublic`}>Public depot</Label>
          <p className="text-xs text-muted-foreground">
            {isPublic
              ? "Other logged-in users can view this depot (read-only)"
              : "Only visible to you and the users you share it with"}
          </p>
        </div>
        <Switch
          id={`${id}-isPublic`}
          checked={isPublic}
          onCheckedChange={onIsPublicChange}
          disabled={disabled}
        />
      </div>
    </>
  );
}

/** The depot fields of a submitted form, as the API expects them. */
export function depotFieldValues(form: FormData, isPublic: boolean) {
  return {
    name: formText(form, "name"),
    description: formText(form, "description") || null,
    // Empty stays empty, so a cleared field in the settings fails validation
    currency: formText(form, "currency"),
    isPublic,
  };
}
