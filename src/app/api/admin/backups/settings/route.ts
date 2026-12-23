import { apiRoute } from "@/lib/api/handler";
import { BackupSettingsSchema } from "@/lib/api/schemas";
import { backupOverview, saveBackupSettings } from "@/lib/backup/service";

export const PUT = apiRoute({ admin: true, body: BackupSettingsSchema }, async ({ body }) => {
  saveBackupSettings(body);
  return backupOverview();
});
