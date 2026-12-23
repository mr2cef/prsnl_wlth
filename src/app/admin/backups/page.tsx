import { BackupPage } from "@/components/backup-page";
import { backupOverview } from "@/lib/backup/service";
import { requireAdmin } from "@/lib/session";

export default async function AdminBackupsPage() {
  await requireAdmin();
  return <BackupPage overview={backupOverview()} />;
}
