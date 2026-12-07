import { notFound } from "next/navigation";

import { DepotSettings } from "@/components/depot-settings";
import { findDepotForUser } from "@/lib/depot-access";
import { requireUser } from "@/lib/session";

export default async function DepotSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  // Settings, sharing and deletion are for the owner only
  const depot = await findDepotForUser(id, user.id, "owner");
  if (!depot) notFound();

  const { name, description, currency, isPublic } = depot;
  return <DepotSettings depot={{ id, name, description, currency, isPublic }} />;
}
