import { notFound, tooManyRequests } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { refreshDepotNow } from "@/lib/depot-refresh";
import { claimRefresh, MANUAL_REFRESH_INTERVAL_MS, releaseRefresh } from "@/lib/refresh-limit";

/** Refreshes a depot's market data now; each user may do so once every 15 minutes. */
export const POST = apiRoute({ params: IdParams }, async ({ user, params }) => {
  const depot = await findDepotForUser(params.id, user.id, "read");
  if (!depot) throw notFound();

  // Per user: a viewer of a shared depot cannot block its owner, and one user with
  // several depots cannot multiply the load on Yahoo
  const key = `depot:${user.id}`;
  const retryAfterMs = claimRefresh(key);
  if (retryAfterMs > 0) throw tooManyRequests("Refreshed recently", { retryAfterMs });

  try {
    await refreshDepotNow(depot);
  } catch (err) {
    releaseRefresh(key);
    throw err;
  }
  return { retryAfterMs: MANUAL_REFRESH_INTERVAL_MS };
});
