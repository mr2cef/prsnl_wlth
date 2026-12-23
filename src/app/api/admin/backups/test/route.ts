import { apiRoute } from "@/lib/api/handler";
import { BackupSettingsSchema } from "@/lib/api/schemas";
import { testConnection } from "@/lib/backup/service";

export const POST = apiRoute(
  { admin: true, confirmed: true, body: BackupSettingsSchema },
  async ({ body }) => {
    await testConnection(body);
  },
);
