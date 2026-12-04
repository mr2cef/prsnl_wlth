import { DcfAmount } from "@/components/dcf-result-column";
import type { SensitivityTable } from "@/lib/dcf";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const isClose = (a: number, b: number) => Math.abs(a - b) < 0.001;
const axisLabel = (rate: number) => `${formatNumber(rate * 100, 0)}%`;
const HEADER_CELL = "border bg-muted/30 p-1.5 font-normal text-muted-foreground tabular-nums";

/** Intrinsic value per share across discount rate × terminal growth rate. */
export function DcfSensitivityTable({
  table,
  discountRate,
  terminalGrowthRate,
  currency,
}: {
  table: SensitivityTable;
  /** The current inputs, highlighted in the grid. */
  discountRate: number;
  terminalGrowthRate: number;
  currency: string | null;
}) {
  return (
    <div className="mt-6">
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
        Sensitivity: Intrinsic Value per Share
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className={cn(HEADER_CELL, "text-left")}>g \ r</th>
              {table.discountRates.map((d, di) => (
                <th key={di} className={cn(HEADER_CELL, "text-center")}>
                  {axisLabel(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.terminalGrowthRates.map((g, gi) => (
              <tr key={gi}>
                <td className={cn(HEADER_CELL, "text-center")}>{axisLabel(g)}</td>
                {table.values[gi].map((cell, di) => {
                  const undervalued = (cell?.margin?.marginDollar ?? 0) > 0;
                  return (
                    <td
                      key={di}
                      className={cn(
                        "border p-1.5 text-center tabular-nums",
                        cell &&
                          (undervalued
                            ? "border-green-800/40 bg-green-950/40"
                            : "border-red-800/40 bg-red-950/40"),
                        isClose(table.discountRates[di], discountRate) &&
                          isClose(g, terminalGrowthRate) &&
                          "ring-1 ring-foreground/30 ring-inset",
                      )}
                    >
                      {cell ? (
                        <>
                          <div className="font-medium">
                            <DcfAmount value={cell.intrinsicValuePerShare} currency={currency} />
                          </div>
                          <div className="mt-0.5 text-[10px] text-muted-foreground">
                            {cell.margin ? formatPercent(cell.margin.marginPct, 0) : "N/A"}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">N/A</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        r = discount rate · g = terminal growth rate · Green = undervalued vs current price
      </p>
    </div>
  );
}
