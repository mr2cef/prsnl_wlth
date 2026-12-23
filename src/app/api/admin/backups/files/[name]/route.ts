import { apiRoute } from "@/lib/api/handler";
import { BackupParams } from "@/lib/api/schemas";
import { deleteBackup, downloadBackup, logBackupAction } from "@/lib/backup/service";

export const GET = apiRoute(
  { admin: true, confirmed: true, params: BackupParams },
  async ({ user, params }) => {
    const file = await downloadBackup(params.name);
    logBackupAction(user, `downloads ${params.name}`);
    return new Response(file.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${params.name}"`,
        "Cache-Control": "no-store",
      },
    });
  },
);

export const DELETE = apiRoute(
  { admin: true, confirmed: true, params: BackupParams },
  async ({ user, params }) => {
    await deleteBackup(params.name);
    logBackupAction(user, `deleted ${params.name}`);
  },
);
