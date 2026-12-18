import Link from "next/link";

/** Ticker that opens its stock page; used in table rows. */
export function TickerLink({ ticker }: { ticker: string }) {
  return (
    <Link
      href={`/stocks/${ticker}`}
      // Each stock page renders with its own price history: prefetching every row of a
      // table at once overloads a small server
      prefetch={false}
      className="font-mono text-[13px] font-medium hover:underline"
    >
      {ticker}
    </Link>
  );
}
