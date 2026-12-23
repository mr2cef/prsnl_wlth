"use client";

import { MoreHorizontal } from "lucide-react";

import type { RestoreSource } from "@/components/backup-restore-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-message";
import { TableSkeleton } from "@/components/page-skeletons";
import { useConfirmPassword } from "@/components/password-confirm";
import { Tag } from "@/components/tag";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api-client";
import { formatBytes, formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useLoad } from "@/lib/use-load";

/** Backups in the bucket, newest first; `loadKey` is null while no storage is set up. */
export function BackupList({
  loadKey,
  timeZone,
  onRestore,
  onDeleted,
}: {
  loadKey: string | null;
  timeZone: string;
  onRestore: (source: RestoreSource) => void;
  onDeleted: () => void;
}) {
  const backups = useLoad(loadKey, () => api.backups.list());
  const confirmPassword = useConfirmPassword();
  const download = useAction(async (name: string) => {
    await confirmPassword();
    window.location.assign(api.backups.downloadUrl(name));
  }, "Failed to download the backup");
  const remove = useAction(async (name: string) => {
    await confirmPassword();
    await api.backups.remove(name);
    onDeleted();
  }, "Failed to delete the backup");

  if (loadKey === null) {
    return (
      <EmptyState
        title="No S3 storage set up"
        description="Enter the access to a bucket below, for example at Scaleway."
      />
    );
  }
  if (backups.loading) return <TableSkeleton rows={3} />;
  if (!backups.data) {
    return <FormError message={errorMessage(backups.error, "Failed to load the backups")} />;
  }
  if (backups.data.length === 0) return <EmptyState title="No backups yet" />;

  return (
    <>
      <FormError message={remove.error ?? download.error} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Created</TableHead>
            <TableHead>Size</TableHead>
            <TableHead />
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {backups.data.map((backup) => (
            <TableRow key={backup.name}>
              <TableCell className="tabular-nums">
                {formatDateTime(backup.createdAt, timeZone)}
              </TableCell>
              <TableCell className="text-muted-foreground tabular-nums">
                {formatBytes(backup.size)}
              </TableCell>
              <TableCell>{backup.encrypted && <Tag>Encrypted</Tag>}</TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={remove.pending}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Actions</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onRestore({ backup })}>
                      Restore
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => download.run(backup.name)}>
                      Download
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() =>
                        window.confirm(
                          `Delete the backup of ${formatDateTime(backup.createdAt, timeZone)}?`,
                        ) && remove.run(backup.name)
                      }
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
