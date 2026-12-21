import { AppLink } from "@/components/app-link";

/** Ticker that opens its stock page; used in table rows. */
export function TickerLink({ ticker }: { ticker: string }) {
  return (
    <AppLink
      href={`/stocks/${ticker}`}
      className="font-mono text-[13px] font-medium hover:underline"
    >
      {ticker}
    </AppLink>
  );
}
