export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Dynamic imports keep these modules out of the Edge runtime.
  if (process.env.NODE_ENV === "production") {
    const { prepareProduction } = await import("./lib/startup");
    await prepareProduction();
  }
  const { startStockRefreshJob } = await import("./jobs/refresh-stock-cache");
  startStockRefreshJob();
  const { startBackupJob } = await import("./jobs/backup");
  startBackupJob();
}
