"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackupList } from "@/components/backup-list";
import { BackupRestoreDialog, type RestoreSource } from "@/components/backup-restore-dialog";
import { BackupSettingsForm } from "@/components/backup-settings-form";
import { FormError, FormWarning } from "@/components/form-message";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import type { BackupOverview } from "@/lib/backup/service";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";

/** Backups for admins: outcome and next run, the backups in the bucket, settings. */
export function BackupPage({ overview }: { overview: BackupOverview }) {
  const router = useRouter();
  const { settings, lastRun, nextRunAt, timeZone } = overview;
  const [listKey, setListKey] = useState(0);
  const [restoring, setRestoring] = useState<RestoreSource | null>(null);
  const time = (iso: string) => formatDateTime(iso, timeZone);

  const refresh = () => {
    setListKey((key) => key + 1);
    router.refresh();
  };
  const backUp = useAction(async () => {
    try {
      await api.backups.create();
    } finally {
      refresh();
    }
  }, "Backup failed");

  const status = [
    lastRun
      ? `Last backup ${time(lastRun.at)}${lastRun.error ? " (failed)" : ""}`
      : "No backup yet",
    nextRunAt ? `next one ${time(nextRunAt)}` : "schedule is off",
  ].join(", ");

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title="Backups"
        description={status}
        actions={
          <Button onClick={() => backUp.run()} disabled={!settings || backUp.pending}>
            {backUp.pending ? "Backing up..." : "Back up now"}
          </Button>
        }
      />

      {/* The failed click is also the last run */}
      <FormError
        message={
          backUp.error ??
          (!backUp.pending &&
            lastRun?.error &&
            `The backup of ${time(lastRun.at)} failed. ${lastRun.error}`)
        }
      />
      <FormWarning message={lastRun?.warning} />
      <FormWarning
        message={
          overview.restoreFailed &&
          "The last restore could not be used, so the previous database is back in place. The container log says why."
        }
      />

      <section className="space-y-2">
        <SectionHeader
          title="Saved backups"
          actions={
            <Button variant="outline" size="sm" onClick={() => setRestoring({ upload: true })}>
              Restore from file
            </Button>
          }
        />
        <BackupList
          loadKey={
            settings && `${listKey}:${settings.endpoint}/${settings.bucket}/${settings.folder}`
          }
          timeZone={timeZone}
          onRestore={setRestoring}
          onDeleted={refresh}
        />
      </section>

      <BackupSettingsForm overview={overview} onSaved={refresh} />

      <BackupRestoreDialog
        source={restoring}
        canRestore={overview.canRestore}
        encrypts={settings?.encrypt ?? false}
        timeZone={timeZone}
        onClose={() => setRestoring(null)}
      />
    </div>
  );
}
