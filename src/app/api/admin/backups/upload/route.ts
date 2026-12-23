import { badRequest } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { MAX_BACKUP_BYTES } from "@/lib/backup/database";
import { logBackupAction, restoreBackup } from "@/lib/backup/service";

/**
 * Restores an uploaded backup: form data with `file` and optionally `password`. Left out of
 * src/proxy.ts, which would cut a body over 10 MB.
 */
export const POST = apiRoute({ admin: true, confirmed: true }, async ({ request, user }) => {
  // Checked before reading, since the form ends up in memory as a whole
  const size = request.headers.get("content-length");
  if (size === null) throw badRequest("The size of the upload is missing");
  if (Number(size) > MAX_BACKUP_BYTES) throw badRequest("The backup is too large");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const password = form?.get("password");
  if (!(file instanceof File) || file.size === 0) throw badRequest("Choose a backup file");
  logBackupAction(user, "restores an uploaded backup");
  await restoreBackup(
    file.name,
    async () => Buffer.from(await file.arrayBuffer()),
    typeof password === "string" ? password : undefined,
  );
});
