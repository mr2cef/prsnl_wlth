"use client";

import { useMemo, useRef, useState } from "react";

import { DcfResultColumn } from "@/components/dcf-result-column";
import { DcfSensitivityTable } from "@/components/dcf-sensitivity-table";
import { FormError, FormWarning } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, toastError } from "@/lib/api-client";
import {
  buildDcfDraft,
  computeSensitivity,
  isDcfError,
  toDcfInputs,
  valueWithDcf,
  type DcfApiDefaults,
  type DcfDraft,
  type DcfOverride,
} from "@/lib/dcf";
import { cn } from "@/lib/utils";

interface DcfCalculatorProps {
  ticker: string;
  apiDefaults: DcfApiDefaults;
  savedOverride: DcfOverride | null;
  currentPrice: number | null;
  currency: string | null;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

const SAVE_DELAY_MS = 800;
const SAVED_VISIBLE_MS = 2000;

/** amount: absolute, may be empty · percent: stored as a fraction, edited in % · years: 1–20 */
const FIELDS: { name: keyof DcfDraft; label: string; kind: "amount" | "percent" | "years" }[] = [
  { name: "baseFcf", label: "Base free cash flow", kind: "amount" },
  { name: "sharesOutstanding", label: "Shares outstanding", kind: "amount" },
  { name: "growthRate1", label: "Stage 1 growth rate (%)", kind: "percent" },
  { name: "growthRate2", label: "Stage 2 growth rate (%)", kind: "percent" },
  { name: "terminalGrowthRate", label: "Terminal growth rate (%)", kind: "percent" },
  { name: "discountRate", label: "Discount rate (%)", kind: "percent" },
  { name: "stage1Years", label: "Stage 1 years", kind: "years" },
  { name: "stage2Years", label: "Stage 2 years", kind: "years" },
];

const SAVE_STATUS: Record<SaveStatus, { text: string; className: string }> = {
  idle: { text: "", className: "opacity-0" },
  saving: { text: "Saving...", className: "text-muted-foreground" },
  saved: { text: "Saved", className: "text-muted-foreground" },
  error: { text: "Error saving", className: "text-destructive" },
};

const DCF_ERRORS: Record<string, string> = {
  invalid_rates: "Discount rate must exceed terminal growth rate",
  invalid_shares: "Invalid shares outstanding",
};

export function DcfCalculator({
  ticker,
  apiDefaults,
  savedOverride,
  currentPrice,
  currency,
}: DcfCalculatorProps) {
  const [draft, setDraft] = useState(() => buildDcfDraft(apiDefaults, savedOverride));
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [hasUserEdited, setHasUserEdited] = useState(savedOverride !== null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fadeRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  function save({ sharesOutstanding: _shares, ...override }: DcfDraft) {
    setSaveStatus("saving");
    api.dcf
      .save(ticker, override)
      .then(() => {
        setSaveStatus("saved");
        clearTimeout(fadeRef.current);
        fadeRef.current = setTimeout(() => setSaveStatus("idle"), SAVED_VISIBLE_MS);
      })
      .catch(() => setSaveStatus("error"));
  }

  function handleChange(key: keyof DcfDraft, value: number | null) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    setHasUserEdited(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => save(next), SAVE_DELAY_MS);
  }

  function handleReset() {
    clearTimeout(debounceRef.current);
    clearTimeout(fadeRef.current);
    // The inputs reset locally either way; the saved override may survive a failure
    api.dcf.reset(ticker).catch((err) => toastError(err, "Could not reset the saved inputs"));
    setDraft(buildDcfDraft(apiDefaults, null));
    setHasUserEdited(false);
    setSaveStatus("idle");
  }

  const apiValuation = useMemo(() => {
    const inputs = toDcfInputs(buildDcfDraft(apiDefaults, null));
    const v = inputs && valueWithDcf(inputs, currentPrice);
    return v && !isDcfError(v) ? v : null;
  }, [apiDefaults, currentPrice]);

  const inputs = useMemo(() => toDcfInputs(draft), [draft]);
  const userValuation = useMemo(
    () => inputs && valueWithDcf(inputs, currentPrice),
    [inputs, currentPrice],
  );
  const sensitivity = useMemo(
    () => inputs && computeSensitivity(inputs, currentPrice),
    [inputs, currentPrice],
  );

  const userError = userValuation && isDcfError(userValuation) ? userValuation.error : null;
  const fcfUnavailable = apiDefaults.fcf == null && draft.baseFcf == null;
  const sharesUnavailable =
    apiDefaults.sharesOutstanding == null && draft.sharesOutstanding == null;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <Card className="flex-1">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{ticker} DCF inputs</CardTitle>
            <span className={cn("text-xs transition-opacity", SAVE_STATUS[saveStatus].className)}>
              {SAVE_STATUS[saveStatus].text}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {FIELDS.map((field) => (
            <DcfField
              key={field.name}
              {...field}
              label={
                field.name === "baseFcf" && currency ? `${field.label} (${currency})` : field.label
              }
              value={draft[field.name]}
              onChange={(value) => handleChange(field.name, value)}
            />
          ))}
          <Button variant="outline" size="sm" onClick={handleReset} className="mt-2 w-full">
            Reset to API data
          </Button>
        </CardContent>
      </Card>

      <Card className="flex-1">
        <CardHeader>
          <CardTitle>Valuation results</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormWarning message={fcfUnavailable && "FCF unavailable: enter it manually"} />
          <FormWarning
            message={sharesUnavailable && "Shares outstanding unavailable: enter them manually"}
          />
          <FormError message={userError && (DCF_ERRORS[userError] ?? userError)} />
          <FormWarning
            message={
              draft.baseFcf != null &&
              draft.baseFcf < 0 &&
              "FCF is negative — results may not be meaningful for this company."
            }
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">API defaults</h3>
              {apiValuation ? (
                <DcfResultColumn
                  valuation={apiValuation}
                  currentPrice={currentPrice}
                  currency={currency}
                />
              ) : (
                <p className="text-sm text-muted-foreground">N/A</p>
              )}
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Your inputs</h3>
              {!hasUserEdited ? (
                <p className="text-sm text-muted-foreground/50">No overrides yet</p>
              ) : userValuation && !isDcfError(userValuation) ? (
                <DcfResultColumn
                  valuation={userValuation}
                  currentPrice={currentPrice}
                  currency={currency}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {userError ? "N/A" : "Enter FCF and shares to compute"}
                </p>
              )}
            </div>
          </div>

          {sensitivity ? (
            <DcfSensitivityTable
              table={sensitivity}
              discountRate={draft.discountRate}
              terminalGrowthRate={draft.terminalGrowthRate}
              currency={currency}
            />
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">
              Sensitivity table requires FCF data.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DcfField({
  name: id,
  label,
  kind,
  value,
  onChange,
}: (typeof FIELDS)[number] & { value: number | null; onChange: (value: number | null) => void }) {
  const percent = kind === "percent";
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        step={percent ? "0.1" : undefined}
        min={kind === "years" ? 1 : undefined}
        max={kind === "years" ? 20 : undefined}
        value={value == null ? "" : percent ? Number((value * 100).toFixed(4)) : value}
        onChange={(e) => {
          const raw = e.target.value;
          if (kind === "amount") onChange(raw === "" ? null : Number(raw));
          else onChange(percent ? Number(raw) / 100 : Number(raw));
        }}
        placeholder={kind === "amount" ? "Enter manually..." : undefined}
        className={cn(value == null && "border-warn")}
      />
    </div>
  );
}
