import { Money } from "@/components/value";

/**
 * An amount in the depot currency with the listing-currency amount below it for
 * foreign holdings. Shows the one that is known if the other is not (no FX rate, or no
 * cost in the listing currency).
 */
export function DualCurrencyValue({
  native,
  converted,
  currency,
  fxRate,
  depotCurrency,
  colored,
}: {
  native: string | null;
  converted: string | null;
  /** Listing currency, null when unknown. */
  currency: string | null;
  fxRate: number | null;
  depotCurrency: string;
  /** Gain/loss color and sign, for P&L. */
  colored?: boolean;
}) {
  if (converted === null && native === null) {
    return <span className="text-muted-foreground">N/A</span>;
  }
  if (converted === null) return <Money value={native} currency={currency} colored={colored} />;

  const foreign = currency !== depotCurrency;
  return (
    <div>
      <span
        title={
          foreign && fxRate != null
            ? `1 ${currency} = ${fxRate.toFixed(4)} ${depotCurrency}`
            : undefined
        }
      >
        <Money value={converted} currency={depotCurrency} colored={colored} />
      </span>
      {foreign && native !== null && (
        <div className="text-xs text-muted-foreground">
          <Money value={native} currency={currency} signed={colored} />
        </div>
      )}
    </div>
  );
}
