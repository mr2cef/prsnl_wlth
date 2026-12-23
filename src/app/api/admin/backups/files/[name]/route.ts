import { apiRoute } from "@/lib/api/handler";
import { BackupParams } from "@/lib/api/schemas";
import { deleteBackup, downloadBackup } from "@/lib/backup/service";

export const GET = apiRoute({ admin: true, params: BackupParams }, async ({ params }) => {
  const file = await downloadBackup(params.name);
  return new Response(file.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${params.name}"`,
      "Cache-Control": "no-store",
    },
  });
});

export const DELETE = apiRoute({ admin: true, params: BackupParams }, ({ params }) =>
  deleteBackup(params.name),
);
