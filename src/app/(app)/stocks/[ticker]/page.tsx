import { DcfCalculator } from "@/components/dcf-calculator";
import { ExpandableText } from "@/components/expandable-text";
import { SectionHeader } from "@/components/page-header";
import { StockFundamentalsCard } from "@/components/stock-fundamentals-card";
import { StockHeaderActions } from "@/components/stock-header-actions";
import { StockPositionCard } from "@/components/stock-position-card";
import { StockPriceChart } from "@/components/stock-price-chart";
import { Tag } from "@/components/tag";
import { TickerSearchNav } from "@/components/ticker-search-nav";
import { formatCurrency, gainLossClass, priceChange } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { loadStockPage } from "@/lib/stock/stock-page";
import { cn } from "@/lib/utils";

export default async function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const user = await requireUser();

  const upper = ticker.toUpperCase();
  const data = await loadStockPage(upper, user.id);
  const { stock, currentPrice, currency, chartData, description, positions } = data;
  const dailyChange = priceChange(chartData.at(-2)?.close, chartData.at(-1)?.close, currency);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-mono text-[22px] leading-tight font-semibold">{upper}</h1>
            {stock?.name && <span className="text-base text-muted-foreground">{stock.name}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {currentPrice != null && currency && (
              <span className="text-xl font-medium tabular-nums">
                {formatCurrency(currentPrice, currency)}
              </span>
            )}
            {dailyChange && (
              <span
                className={cn("text-sm font-medium tabular-nums", gainLossClass(dailyChange.diff))}
              >
                {dailyChange.label}
              </span>
            )}
          </div>
        </div>

        {/* Ticker search + header actions — right side on desktop */}
        <div className="flex flex-col gap-3 sm:items-end">
          <div className="w-full sm:w-64">
            <TickerSearchNav />
          </div>
          <StockHeaderActions
            ticker={upper}
            currentPrice={currentPrice}
            currency={currency}
            initialWatchlistId={data.watchlistId}
            depots={data.depots}
          />
        </div>
      </div>

      {/* POSITION CARD (conditional — only if user owns this stock) */}
      {positions.length > 0 && <StockPositionCard positions={positions} currency={currency} />}

      {/* PRICE CHART SECTION */}
      <StockPriceChart ticker={upper} currency={currency} initialData={chartData} />

      {/* COMPANY INFO SECTION */}
      {(description || stock?.sector || stock?.industry) && (
        <div>
          <SectionHeader title="About" className="mb-3" />
          <div className="space-y-3 rounded-lg border border-border p-4">
            {(stock?.sector || stock?.industry) && (
              <div className="flex flex-wrap gap-2">
                {stock?.sector && <Tag>{stock.sector}</Tag>}
                {stock?.industry && <Tag>{stock.industry}</Tag>}
              </div>
            )}
            {description && (
              <ExpandableText
                text={description}
                maxLength={300}
                className="text-sm leading-relaxed text-muted-foreground"
              />
            )}
          </div>
        </div>
      )}

      {/* FUNDAMENTALS SECTION */}
      <StockFundamentalsCard {...data.fundamentals} />

      {/* DCF CALCULATOR SECTION */}
      <div>
        <SectionHeader title="DCF valuation" className="mb-3" />
        <DcfCalculator
          ticker={upper}
          apiDefaults={data.dcfDefaults}
          savedOverride={data.dcfOverride}
          currentPrice={currentPrice}
          currency={currency}
        />
      </div>
    </div>
  );
}
