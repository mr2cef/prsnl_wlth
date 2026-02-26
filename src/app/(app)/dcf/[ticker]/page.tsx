import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DcfCalculator } from "@/components/dcf-calculator";

export default async function DcfPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const upperTicker = ticker.toUpperCase();

  const [fundamentalsRow, overrideRow, priceRow] = await Promise.all([
    prisma.fundamentalsCache.findUnique({ where: { ticker: upperTicker } }),
    prisma.dcfOverride.findUnique({
      where: { userId_ticker: { userId: session.user.id, ticker: upperTicker } },
    }),
    prisma.priceCache.findFirst({
      where: { ticker: upperTicker },
      orderBy: { date: "desc" },
      select: { close: true, currency: true },
    }),
  ]);

  // Serialize across RSC boundary — BigInt → number, Decimal → number
  const apiDefaults = {
    fcf: fundamentalsRow?.freeCashFlow != null ? Number(fundamentalsRow.freeCashFlow) : null,
    sharesOutstanding: fundamentalsRow?.sharesOutstanding != null
      ? Number(fundamentalsRow.sharesOutstanding)
      : null,
  };

  const savedOverride = overrideRow
    ? {
        baseFcf: overrideRow.baseFcf?.toNumber() ?? null,
        growthRate1: overrideRow.growthRate1?.toNumber() ?? null,
        growthRate2: overrideRow.growthRate2?.toNumber() ?? null,
        terminalGrowthRate: overrideRow.terminalGrowthRate?.toNumber() ?? null,
        discountRate: overrideRow.discountRate?.toNumber() ?? null,
        stage1Years: overrideRow.stage1Years ?? null,
        stage2Years: overrideRow.stage2Years ?? null,
      }
    : null;

  const currentPrice = priceRow?.close?.toNumber() ?? null;
  const currency = priceRow?.currency ?? null;

  return (
    <div className="p-4 md:p-6">
      <DcfCalculator
        ticker={upperTicker}
        apiDefaults={apiDefaults}
        savedOverride={savedOverride}
        currentPrice={currentPrice}
        currency={currency}
      />
    </div>
  );
}
