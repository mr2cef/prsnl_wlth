"use client";

import { useState, useRef, useCallback, useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  computeDcf,
  computeMarginOfSafety,
  isDcfError,
  DCF_DEFAULTS,
  type DcfInputs,
  type DcfResult,
} from "@/lib/dcf";
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface DcfCalculatorProps {
  ticker: string;
  apiDefaults: { fcf: number | null; sharesOutstanding: number | null };
  savedOverride: {
    baseFcf: number | null;
    growthRate1: number | null;
    growthRate2: number | null;
    terminalGrowthRate: number | null;
    discountRate: number | null;
    stage1Years: number | null;
    stage2Years: number | null;
  } | null;
  currentPrice: number | null;
  currency: string | null;
}

type InputState = {
  baseFcf: number | null;
  sharesOutstanding: number | null;
  growthRate1: number;
  growthRate2: number;
  terminalGrowthRate: number;
  discountRate: number;
  stage1Years: number;
  stage2Years: number;
};

function buildInitialInputs(
  apiDefaults: DcfCalculatorProps["apiDefaults"],
  savedOverride: DcfCalculatorProps["savedOverride"],
): InputState {
  return {
    baseFcf: savedOverride?.baseFcf ?? apiDefaults.fcf,
    sharesOutstanding: apiDefaults.sharesOutstanding,
    growthRate1: savedOverride?.growthRate1 ?? DCF_DEFAULTS.growthRate1,
    growthRate2: savedOverride?.growthRate2 ?? DCF_DEFAULTS.growthRate2,
    terminalGrowthRate: savedOverride?.terminalGrowthRate ?? DCF_DEFAULTS.terminalGrowthRate,
    discountRate: savedOverride?.discountRate ?? DCF_DEFAULTS.discountRate,
    stage1Years: savedOverride?.stage1Years ?? DCF_DEFAULTS.stage1Years,
    stage2Years: savedOverride?.stage2Years ?? DCF_DEFAULTS.stage2Years,
  };
}

/** Format currency with null-safety — falls back to plain number if no currency */
const fmtCcy = (value: number, currency: string | null, decimals = 2): string =>
  currency ? formatCurrency(value, currency, decimals) : formatNumber(value, decimals);

// Sensitivity table helpers (module-level — stable, not recreated on render)
const SENSITIVITY_STEPS = 2;
const SENSITIVITY_STEP_SIZE = 0.01; // 1% per step

function generateAxis(center: number, steps: number, stepSize: number): number[] {
  return Array.from({ length: steps * 2 + 1 }, (_, i) =>
    Math.max(0, parseFloat((center + (i - steps) * stepSize).toFixed(4))),
  );
}

export function DcfCalculator({
  ticker,
  apiDefaults,
  savedOverride,
  currentPrice,
  currency,
}: DcfCalculatorProps) {
  const [inputs, setInputs] = useState<InputState>(() =>
    buildInitialInputs(apiDefaults, savedOverride),
  );
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [hasUserEdited, setHasUserEdited] = useState(savedOverride !== null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(
    (snapshot: InputState) => {
      setSaveStatus("saving");
      fetch(`/api/dcf/${ticker}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseFcf: snapshot.baseFcf,
          growthRate1: snapshot.growthRate1,
          growthRate2: snapshot.growthRate2,
          terminalGrowthRate: snapshot.terminalGrowthRate,
          discountRate: snapshot.discountRate,
          stage1Years: snapshot.stage1Years,
          stage2Years: snapshot.stage2Years,
        }),
      })
        .then((res) => {
          if (res.ok) {
            setSaveStatus("saved");
            if (fadeRef.current) clearTimeout(fadeRef.current);
            fadeRef.current = setTimeout(() => setSaveStatus("idle"), 2000);
          } else {
            setSaveStatus("error");
          }
        })
        .catch(() => setSaveStatus("error"));
    },
    [ticker],
  );

  const handleInputChange = useCallback(
    (field: keyof InputState, value: number | null) => {
      setInputs((prev) => {
        const next = { ...prev, [field]: value };
        setHasUserEdited(true);

        // Stale closure prevention: capture snapshot before setTimeout
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => save(next), 800);

        return next;
      });
    },
    [save],
  );

  const handleReset = useCallback(() => {
    // Cancel pending saves
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (fadeRef.current) clearTimeout(fadeRef.current);

    // DELETE override
    fetch(`/api/dcf/${ticker}`, { method: "DELETE" });

    // Reset to apiDefaults + DCF_DEFAULTS (no savedOverride)
    setInputs({
      baseFcf: apiDefaults.fcf,
      sharesOutstanding: apiDefaults.sharesOutstanding,
      growthRate1: DCF_DEFAULTS.growthRate1,
      growthRate2: DCF_DEFAULTS.growthRate2,
      terminalGrowthRate: DCF_DEFAULTS.terminalGrowthRate,
      discountRate: DCF_DEFAULTS.discountRate,
      stage1Years: DCF_DEFAULTS.stage1Years,
      stage2Years: DCF_DEFAULTS.stage2Years,
    });
    setHasUserEdited(false);
    setSaveStatus("idle");
  }, [ticker, apiDefaults]);

  // Compute API defaults result
  const apiResult = useMemo(() => {
    if (apiDefaults.fcf == null || apiDefaults.sharesOutstanding == null) return null;
    const dcfInputs: DcfInputs = {
      baseFcf: apiDefaults.fcf,
      growthRate1: DCF_DEFAULTS.growthRate1,
      growthRate2: DCF_DEFAULTS.growthRate2,
      terminalGrowthRate: DCF_DEFAULTS.terminalGrowthRate,
      discountRate: DCF_DEFAULTS.discountRate,
      stage1Years: DCF_DEFAULTS.stage1Years,
      stage2Years: DCF_DEFAULTS.stage2Years,
      sharesOutstanding: apiDefaults.sharesOutstanding,
    };
    const result = computeDcf(dcfInputs);
    if (isDcfError(result)) return null;
    return result;
  }, [apiDefaults]);

  // Compute user result
  const userResult = useMemo(() => {
    if (inputs.baseFcf == null || inputs.sharesOutstanding == null) return null;
    const dcfInputs: DcfInputs = {
      baseFcf: inputs.baseFcf,
      growthRate1: inputs.growthRate1,
      growthRate2: inputs.growthRate2,
      terminalGrowthRate: inputs.terminalGrowthRate,
      discountRate: inputs.discountRate,
      stage1Years: inputs.stage1Years,
      stage2Years: inputs.stage2Years,
      sharesOutstanding: inputs.sharesOutstanding,
    };
    return computeDcf(dcfInputs);
  }, [inputs]);

  const userError = userResult && isDcfError(userResult) ? userResult.error : null;
  const userDcfResult = userResult && !isDcfError(userResult) ? (userResult as DcfResult) : null;

  const apiMargin =
    apiResult && currentPrice != null
      ? computeMarginOfSafety(apiResult.intrinsicValuePerShare, currentPrice)
      : null;
  const userMargin =
    userDcfResult && currentPrice != null
      ? computeMarginOfSafety(userDcfResult.intrinsicValuePerShare, currentPrice)
      : null;

  const fcfUnavailable = apiDefaults.fcf == null && inputs.baseFcf == null;
  const sharesUnavailable = apiDefaults.sharesOutstanding == null;

  // Sensitivity table: 5×5 grid of DCF results across discount rate × terminal growth rate.
  // Axes and matrix are unified in a single useMemo to guarantee they are always in sync.
  const sensitivityData = useMemo(() => {
    if (inputs.baseFcf == null || inputs.sharesOutstanding == null) {
      return { matrix: null, discountRates: [] as number[], growthRates: [] as number[] };
    }

    const discountRates = generateAxis(
      inputs.discountRate,
      SENSITIVITY_STEPS,
      SENSITIVITY_STEP_SIZE,
    );
    const growthRates = generateAxis(
      inputs.terminalGrowthRate,
      SENSITIVITY_STEPS,
      SENSITIVITY_STEP_SIZE,
    );

    const matrix = growthRates.map((g) =>
      discountRates.map((d) => {
        const result = computeDcf({
          baseFcf: inputs.baseFcf!,
          sharesOutstanding: inputs.sharesOutstanding!,
          growthRate1: inputs.growthRate1,
          growthRate2: inputs.growthRate2,
          terminalGrowthRate: g,
          discountRate: d,
          stage1Years: inputs.stage1Years,
          stage2Years: inputs.stage2Years,
        });

        if (isDcfError(result)) {
          return { intrinsicValue: null, marginPct: null, isUndervalued: false };
        }

        const margin =
          currentPrice != null
            ? computeMarginOfSafety(result.intrinsicValuePerShare, currentPrice)
            : null;

        return {
          intrinsicValue: result.intrinsicValuePerShare,
          marginPct: margin?.marginPct ?? null,
          isUndervalued: currentPrice != null && result.intrinsicValuePerShare > currentPrice,
        };
      }),
    );

    return { matrix, discountRates, growthRates };
  }, [
    inputs.baseFcf,
    inputs.sharesOutstanding,
    inputs.discountRate,
    inputs.terminalGrowthRate,
    inputs.growthRate1,
    inputs.growthRate2,
    inputs.stage1Years,
    inputs.stage2Years,
    currentPrice,
  ]);

  const sensitivityMatrix = sensitivityData.matrix;
  const sensitivityDiscountRates = sensitivityData.discountRates;
  const sensitivityGrowthRates = sensitivityData.growthRates;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Inputs Panel */}
      <Card className="flex-1">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{ticker} DCF Calculator</CardTitle>
            <span
              className={cn(
                "text-xs transition-opacity",
                saveStatus === "saving" && "text-muted-foreground",
                saveStatus === "saved" && "text-green-600",
                saveStatus === "error" && "text-red-500",
                saveStatus === "idle" && "opacity-0",
              )}
            >
              {saveStatus === "saving" && "Saving..."}
              {saveStatus === "saved" && "Saved"}
              {saveStatus === "error" && "Error saving"}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Base FCF */}
          <div className="space-y-1.5">
            <Label htmlFor="baseFcf">Base Free Cash Flow</Label>
            <Input
              id="baseFcf"
              type="number"
              value={inputs.baseFcf ?? ""}
              onChange={(e) =>
                handleInputChange("baseFcf", e.target.value === "" ? null : Number(e.target.value))
              }
              placeholder="Enter FCF..."
              className={cn(fcfUnavailable && "border-yellow-500 ring-1 ring-yellow-500/50")}
            />
          </div>

          {/* Shares Outstanding */}
          <div className="space-y-1.5">
            <Label htmlFor="sharesOutstanding">Shares Outstanding</Label>
            <Input
              id="sharesOutstanding"
              type="number"
              value={inputs.sharesOutstanding ?? ""}
              onChange={(e) =>
                handleInputChange(
                  "sharesOutstanding",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
              placeholder="Enter shares outstanding..."
              className={cn(
                sharesUnavailable &&
                  inputs.sharesOutstanding == null &&
                  "border-yellow-500 ring-1 ring-yellow-500/50",
              )}
            />
          </div>

          {/* Growth Rate 1 (%) */}
          <div className="space-y-1.5">
            <Label htmlFor="growthRate1">Stage 1 Growth Rate (%)</Label>
            <Input
              id="growthRate1"
              type="number"
              step="0.1"
              value={Number((inputs.growthRate1 * 100).toFixed(4))}
              onChange={(e) => handleInputChange("growthRate1", Number(e.target.value) / 100)}
            />
          </div>

          {/* Growth Rate 2 (%) */}
          <div className="space-y-1.5">
            <Label htmlFor="growthRate2">Stage 2 Growth Rate (%)</Label>
            <Input
              id="growthRate2"
              type="number"
              step="0.1"
              value={Number((inputs.growthRate2 * 100).toFixed(4))}
              onChange={(e) => handleInputChange("growthRate2", Number(e.target.value) / 100)}
            />
          </div>

          {/* Terminal Growth Rate (%) */}
          <div className="space-y-1.5">
            <Label htmlFor="terminalGrowthRate">Terminal Growth Rate (%)</Label>
            <Input
              id="terminalGrowthRate"
              type="number"
              step="0.1"
              value={Number((inputs.terminalGrowthRate * 100).toFixed(4))}
              onChange={(e) =>
                handleInputChange("terminalGrowthRate", Number(e.target.value) / 100)
              }
            />
          </div>

          {/* Discount Rate (%) */}
          <div className="space-y-1.5">
            <Label htmlFor="discountRate">Discount Rate (%)</Label>
            <Input
              id="discountRate"
              type="number"
              step="0.1"
              value={Number((inputs.discountRate * 100).toFixed(4))}
              onChange={(e) => handleInputChange("discountRate", Number(e.target.value) / 100)}
            />
          </div>

          {/* Stage 1 Years */}
          <div className="space-y-1.5">
            <Label htmlFor="stage1Years">Stage 1 Years</Label>
            <Input
              id="stage1Years"
              type="number"
              min={1}
              max={20}
              value={inputs.stage1Years}
              onChange={(e) => handleInputChange("stage1Years", Number(e.target.value))}
            />
          </div>

          {/* Stage 2 Years */}
          <div className="space-y-1.5">
            <Label htmlFor="stage2Years">Stage 2 Years</Label>
            <Input
              id="stage2Years"
              type="number"
              min={1}
              max={20}
              value={inputs.stage2Years}
              onChange={(e) => handleInputChange("stage2Years", Number(e.target.value))}
            />
          </div>

          {/* Reset button */}
          <Button variant="destructive" size="sm" onClick={handleReset} className="mt-2 w-full">
            Reset to API data
          </Button>
        </CardContent>
      </Card>

      {/* Results Panel */}
      <Card className="flex-1">
        <CardHeader>
          <CardTitle>Valuation Results</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* FCF unavailable banner */}
          {fcfUnavailable && (
            <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950/30 dark:text-yellow-200">
              Data unavailable — enter FCF manually
            </div>
          )}

          {/* Shares unavailable banner */}
          {sharesUnavailable && inputs.sharesOutstanding == null && (
            <div className="rounded-md border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950/30 dark:text-yellow-200">
              Shares outstanding unavailable — enter manually
            </div>
          )}

          {/* Error messages */}
          {userError === "invalid_rates" && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200">
              Discount rate must exceed terminal growth rate
            </div>
          )}
          {userError === "invalid_shares" && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200">
              Invalid shares outstanding
            </div>
          )}

          {/* Negative FCF note */}
          {inputs.baseFcf != null && inputs.baseFcf < 0 && (
            <div className="rounded-md border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800 dark:border-orange-800 dark:bg-orange-950/30 dark:text-orange-200">
              FCF is negative — results may not be meaningful for this company.
            </div>
          )}

          {/* Dual column results */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">API Defaults</h3>
              {apiResult ? (
                <ResultColumn
                  result={apiResult}
                  margin={apiMargin}
                  currentPrice={currentPrice}
                  currency={currency}
                />
              ) : (
                <p className="text-sm text-muted-foreground">N/A</p>
              )}
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Your Inputs</h3>
              {!hasUserEdited && savedOverride === null ? (
                <p className="text-sm text-muted-foreground/50">No overrides yet</p>
              ) : userDcfResult ? (
                <ResultColumn
                  result={userDcfResult}
                  margin={userMargin}
                  currentPrice={currentPrice}
                  currency={currency}
                />
              ) : userError ? (
                <p className="text-sm text-muted-foreground">—</p>
              ) : (
                <p className="text-sm text-muted-foreground">Enter FCF and shares to compute</p>
              )}
            </div>
          </div>

          {/* Sensitivity Table */}
          {inputs.baseFcf == null || inputs.sharesOutstanding == null ? (
            <p className="mt-4 text-xs text-muted-foreground">
              Sensitivity table requires FCF data.
            </p>
          ) : sensitivityMatrix != null ? (
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
                Sensitivity: Intrinsic Value per Share
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className="border bg-muted/30 p-1.5 text-left font-normal text-muted-foreground">
                        g \ r
                      </th>
                      {sensitivityDiscountRates.map((d, i) => (
                        <th
                          key={i}
                          className="border bg-muted/30 p-1.5 text-center font-normal text-muted-foreground tabular-nums"
                        >
                          {(d * 100).toFixed(0)}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sensitivityGrowthRates.map((g, gi) => (
                      <tr key={gi}>
                        <td className="border bg-muted/30 p-1.5 text-center text-muted-foreground tabular-nums">
                          {(g * 100).toFixed(0)}%
                        </td>
                        {sensitivityMatrix[gi].map((cell, di) => {
                          const discountRate = sensitivityDiscountRates[di];
                          const isCurrentScenario =
                            Math.abs(discountRate - inputs.discountRate) < 0.001 &&
                            Math.abs(g - inputs.terminalGrowthRate) < 0.001;
                          const cellBg =
                            cell.intrinsicValue == null
                              ? ""
                              : cell.isUndervalued
                                ? "bg-green-950/40 border-green-800/40"
                                : "bg-red-950/40 border-red-800/40";
                          return (
                            <td
                              key={di}
                              className={`border p-1.5 text-center tabular-nums ${cellBg} ${
                                isCurrentScenario ? "ring-1 ring-foreground/30 ring-inset" : ""
                              }`}
                            >
                              {cell.intrinsicValue != null ? (
                                <>
                                  <div className="font-medium">
                                    {fmtCcy(cell.intrinsicValue, currency)}
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                                    {cell.marginPct != null
                                      ? `${cell.marginPct >= 0 ? "+" : ""}${cell.marginPct.toFixed(0)}%`
                                      : "—"}
                                  </div>
                                </>
                              ) : (
                                <span className="text-muted-foreground">—</span>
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
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function ResultColumn({
  result,
  margin,
  currentPrice,
  currency,
}: {
  result: DcfResult;
  margin: { marginPct: number; marginDollar: number } | null;
  currentPrice: number | null;
  currency: string | null;
}) {
  const isUpside = margin ? margin.marginDollar >= 0 : false;

  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="text-muted-foreground">Intrinsic Value / Share</p>
        <p className="text-lg font-semibold tabular-nums">
          {fmtCcy(result.intrinsicValuePerShare, currency)}
        </p>
      </div>
      <div>
        <p className="text-muted-foreground">Current Market Price</p>
        <p className="font-medium tabular-nums">
          {currentPrice != null ? fmtCcy(currentPrice, currency) : "N/A"}
        </p>
      </div>
      {margin && (
        <>
          <div>
            <p className="text-muted-foreground">Margin of Safety (%)</p>
            <p
              className={cn(
                "font-medium tabular-nums",
                isUpside ? "text-green-600" : "text-red-500",
              )}
            >
              {margin.marginPct.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Margin of Safety ($)</p>
            <p
              className={cn(
                "font-medium tabular-nums",
                isUpside ? "text-green-600" : "text-red-500",
              )}
            >
              {fmtCcy(margin.marginDollar, currency)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{isUpside ? "Upside" : "Downside"}</p>
            <p
              className={cn(
                "font-semibold tabular-nums",
                isUpside ? "text-green-600" : "text-red-500",
              )}
            >
              {Math.abs(margin.marginPct).toFixed(1)}% {isUpside ? "Upside" : "Downside"}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
