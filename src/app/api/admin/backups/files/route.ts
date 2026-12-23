import { apiRoute } from "@/lib/api/handler";
import { listBackups, runBackup } from "@/lib/backup/service";

export const GET = apiRoute({ admin: true }, () => listBackups());

/** Backs up now. */
export const POST = apiRoute({ admin: true }, () => runBackup());
