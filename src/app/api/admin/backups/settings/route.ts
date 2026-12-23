import { apiRoute } from "@/lib/api/handler";
import { BackupSettingsSchema } from "@/lib/api/schemas";
import { backupOverview, logBackupAction, saveBackupSettings } from "@/lib/backup/service";

export const PUT = apiRoute(
  { admin: true, confirmed: true, body: BackupSettingsSchema },
  async ({ user, body }) => {
    saveBackupSettings(body);
    logBackupAction(
      user,
      `saved the settings, storage ${new URL(body.endpoint).host}/${body.bucket}`,
    );
    return backupOverview();
  },
);
