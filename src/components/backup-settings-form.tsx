"use client";

import { useRef, useState } from "react";

import { FormError, FormSuccess, FormWarning } from "@/components/form-message";
import { useConfirmPassword } from "@/components/password-confirm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { BackupSettingsSchema } from "@/lib/api/schemas";
import { ApiError, api, formText } from "@/lib/api-client";
import type { BackupOverview } from "@/lib/backup/service";
import { useAction } from "@/lib/use-action";

const SAVED = "Saved, leave empty to keep";
const INTERVALS = Array.from({ length: 7 }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? "Every day" : `Every ${i + 1} days`,
}));
const HOURS = Array.from({ length: 24 }, (_, i) => ({
  value: String(i),
  label: `${String(i).padStart(2, "0")}:00`,
}));

/** The form's values, or an error with what is wrong first. */
function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string) => formText(data, name);
  const parsed = BackupSettingsSchema.safeParse({
    ...Object.fromEntries(
      ["endpoint", "region", "bucket", "folder", "accessKeyId", "secretAccessKey", "password"].map(
        (name) => [name, text(name)],
      ),
    ),
    intervalDays: Number(text("intervalDays")),
    hour: Number(text("hour")),
    keep: Number(text("keep")),
    // A switch that is off is missing in the form data
    pathStyle: data.has("pathStyle"),
    enabled: data.has("enabled"),
    encrypt: data.has("encrypt"),
  });
  if (!parsed.success) throw new ApiError(0, parsed.error.issues[0].message);
  return parsed.data;
}

/** Access to the bucket, schedule and encryption. Saved secrets are never sent to the browser. */
export function BackupSettingsForm({
  overview,
  onSaved,
}: {
  overview: BackupOverview;
  onSaved: () => void;
}) {
  const { settings, hasSecretKey, hasPassword, timeZone } = overview;
  const form = useRef<HTMLFormElement>(null);
  const confirmPassword = useConfirmPassword();
  const [endpoint, setEndpoint] = useState(settings?.endpoint ?? "");
  const [encrypt, setEncrypt] = useState(settings?.encrypt ?? false);
  // Only the message of the last button shows
  const [last, setLast] = useState<"save" | "test">("save");

  const save = useAction(async () => {
    if (!form.current) return;
    const values = readForm(form.current);
    await confirmPassword();
    await api.backups.save(values);
    for (const name of ["secretAccessKey", "password"]) {
      const field = form.current.elements.namedItem(name);
      if (field instanceof HTMLInputElement) field.value = "";
    }
    onSaved();
  }, "Failed to save");
  const test = useAction(async () => {
    if (!form.current) return;
    const values = readForm(form.current);
    await confirmPassword();
    await api.backups.test(values);
  }, "Connection failed");
  const busy = save.pending || test.pending;
  const shown = last === "save" ? save : test;

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        setLast("save");
        save.run();
      }}
      className="max-w-3xl space-y-4"
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">S3 storage</CardTitle>
          <CardDescription>
            A private bucket at any S3-compatible provider. Use a key that can only reach this
            bucket.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            name="endpoint"
            label="Endpoint"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="https://s3.fr-par.scw.cloud"
          />
          <Field
            name="region"
            label="Region"
            defaultValue={settings?.region}
            placeholder="fr-par"
          />
          <Field
            name="bucket"
            label="Bucket"
            defaultValue={settings?.bucket}
            placeholder="my-backups"
          />
          <Field name="folder" label="Folder" defaultValue={settings?.folder ?? "depot-manager"} />
          <Field name="accessKeyId" label="Access key" defaultValue={settings?.accessKeyId} />
          <Field
            name="secretAccessKey"
            label="Secret key"
            type="password"
            placeholder={hasSecretKey ? SAVED : ""}
          />
          <SwitchField
            name="pathStyle"
            label="Bucket in the path"
            description="endpoint/bucket instead of bucket.endpoint. Works with most providers."
            defaultChecked={settings?.pathStyle ?? true}
          />
          {/^http:/i.test(endpoint.trim()) && (
            <div className="sm:col-span-2">
              <FormWarning message="Without https, anyone on the way can read the backups. Only use this inside your own network." />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule</CardTitle>
          <CardDescription>A backup missed while the app was off is made up for.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <SwitchField
            name="enabled"
            label="Automatic backups"
            defaultChecked={settings?.enabled ?? true}
          />
          <SelectField
            name="intervalDays"
            label="Interval"
            options={INTERVALS}
            defaultValue={String(settings?.intervalDays ?? 1)}
          />
          <SelectField
            name="hour"
            label={`Time (${timeZone})`}
            options={HOURS}
            defaultValue={String(settings?.hour ?? 3)}
          />
          <Field
            name="keep"
            label="Backups to keep (0 = all)"
            type="number"
            min={0}
            max={999}
            defaultValue={settings?.keep ?? 14}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Encryption</CardTitle>
          <CardDescription>
            Optional. Backups hold all financial data and the password hashes of the users.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <SwitchField
            name="encrypt"
            label="Encrypt backups"
            checked={encrypt}
            onCheckedChange={setEncrypt}
          />
          {encrypt && (
            <>
              <Field
                name="password"
                label="Password"
                type="password"
                placeholder={hasPassword ? SAVED : "At least 12 characters"}
              />
              <div className="sm:col-span-2">
                <FormWarning message="Keep this password outside the app as well. Without it, an encrypted backup cannot be restored on a new server. Older backups keep the password they were made with." />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <FormError message={shown.error} />
      <FormSuccess
        message={shown.done && !busy && (last === "save" ? "Settings saved" : "Connection works")}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {save.pending ? "Saving..." : "Save"}
        </Button>
        <Button
          variant="outline"
          type="button"
          disabled={busy}
          onClick={() => {
            setLast("test");
            test.run();
          }}
        >
          {test.pending ? "Testing..." : "Test connection"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  name,
  label,
  ...props
}: { name: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-2">
      <Label htmlFor={`backup-${name}`}>{label}</Label>
      <Input
        id={`backup-${name}`}
        name={name}
        autoComplete={props.type === "password" ? "new-password" : "off"}
        {...props}
      />
    </div>
  );
}

function SelectField({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  defaultValue: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={`backup-${name}`}>{label}</Label>
      <Select name={name} defaultValue={defaultValue}>
        <SelectTrigger id={`backup-${name}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function SwitchField({
  name,
  label,
  description,
  ...props
}: { name: string; label: string; description?: string } & React.ComponentProps<typeof Switch>) {
  return (
    <div className="flex items-center justify-between gap-4 sm:col-span-2">
      <div className="space-y-0.5">
        <Label htmlFor={`backup-${name}`}>{label}</Label>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={`backup-${name}`} name={name} {...props} />
    </div>
  );
}
