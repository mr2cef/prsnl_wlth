import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { computeHoldings } from "@/lib/holdings";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { subDays, addDays } from "date-fns";
import {
  DividendCalendarTable,
  type DividendRow,
} from "@/components/dividend-calendar-table";

export default async function DividendsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  // Step 1: Gather all transactions across owned depots only (Pitfall 5)
  const transactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: session.user.id } },
    orderBy: { date: "asc" },
    select: { ticker: true, type: true, quantity: true, price: true, fees: true },
  });

  // Step 2: Compute current holdings (ticker -> Holding)
  const holdingsMap = computeHoldings(transactions);
  const heldTickers = [...holdingsMap.keys()].filter((t) =>
    holdingsMap.get(t)!.quantity.greaterThan(0)
  );

  if (heldTickers.length === 0) {
    return (
      <div className="p-4 md:p-6 space-y-4 md:space-y-6">
        <DividendCalendarTable rows={[]} />
      </div>
    );
  }

  // Step 3: Query Dividend table for -30/+90 day window
  const now = new Date();
  const windowStart = subDays(now, 30);
  const windowEnd = addDays(now, 90);

  const dividends = await prisma.dividend.findMany({
    where: {
      ticker: { in: heldTickers },
      source: "announced",
      exDate: { gte: windowStart, lte: windowEnd },
    },
    include: { stock: { select: { name: true } } },
    orderBy: { exDate: "asc" },
  });

  // Step 4: Build rows — serialize Decimals to strings (project decision [03-03])
  const rows: DividendRow[] = dividends.map((d) => {
    const holding = holdingsMap.get(d.ticker);
    const shares = holding?.quantity ?? new Prisma.Decimal(0);
    const estPayout = shares.times(d.amount);
    return {
      ticker: d.ticker,
      name: d.stock?.name ?? null,
      exDate: d.exDate.toISOString(),
      estPayout: estPayout.toFixed(2),
      sharesHeld: shares.toFixed(0),
      amountPerShare: d.amount.toFixed(2),
      currency: d.currency,
      isPast: d.exDate < now,
    };
  });

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <DividendCalendarTable rows={rows} />
    </div>
  );
}
