import { badRequest } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { restoreBackup } from "@/lib/backup/service";

/**
 * Restores an uploaded backup: form data with `file` and optionally `password`. Left out of
 * src/proxy.ts, which would cut a body over 10 MB.
 */
export const POST = apiRoute({ admin: true }, async ({ request }) => {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const password = form?.get("password");
  if (!(file instanceof File) || file.size === 0) throw badRequest("Choose a backup file");
  await restoreBackup(
    async () => Buffer.from(await file.arrayBuffer()),
    typeof password === "string" ? password : undefined,
  );
});
