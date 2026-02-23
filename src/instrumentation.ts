export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Dynamic import ensures the job module is only loaded in Node.js runtime (not Edge)
    const { startStockRefreshJob } = await import('./jobs/refresh-stock-cache');
    startStockRefreshJob();
  }
}
