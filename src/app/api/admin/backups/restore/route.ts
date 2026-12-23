import { apiRoute } from "@/lib/api/handler";
import { RestoreBackupSchema } from "@/lib/api/schemas";
import { loadBackup, logBackupAction, restoreBackup } from "@/lib/backup/service";

/** Restores a backup from the bucket; the server restarts right after the response. */
export const POST = apiRoute(
  { admin: true, confirmed: true, body: RestoreBackupSchema },
  async ({ user, body: { name, password } }) => {
    logBackupAction(user, `restores ${name}`);
    await restoreBackup(name, () => loadBackup(name), password);
  },
);
