import { apiRoute } from "@/lib/api/handler";
import { RestoreBackupSchema } from "@/lib/api/schemas";
import { downloadBackup, restoreBackup } from "@/lib/backup/service";

/** Restores a backup from the bucket; the server restarts right after the response. */
export const POST = apiRoute({ admin: true, body: RestoreBackupSchema }, ({ body }) =>
  restoreBackup(
    async () => Buffer.from(await (await downloadBackup(body.name)).arrayBuffer()),
    body.password,
  ),
);
