import { notFound } from "next/navigation";

import { DepotSettings } from "@/components/depot-settings";
import { findDepotForUser, SHARE_INCLUDE } from "@/lib/depot-access";
import { requireUser } from "@/lib/session";

export default async function DepotSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  // Settings, sharing and deletion are for the owner only
  const depot = await findDepotForUser(id, user.id, "owner", {
    include: { shares: { include: SHARE_INCLUDE, orderBy: { createdAt: "asc" } } },
  });
  if (!depot) notFound();

  const { name, description, currency, isPublic, shares } = depot;
  return <DepotSettings depot={{ id, name, description, currency, isPublic }} shares={shares} />;
}
