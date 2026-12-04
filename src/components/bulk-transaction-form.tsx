"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Per-row schema (string-based, mirrors add-transaction-dialog pattern)
const rowSchema = z
  .object({
    type: z.enum(["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"]),
    ticker: z.string().max(20).optional(),
    date: z.string().min(1, "Required"),
    quantity: z.string().optional(),
    price: z.string().optional(),
    amount: z.string().optional(),
    fees: z.string(),
    currency: z.string().length(3, "Must be 3 letters"),
    notes: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "BUY" || data.type === "SELL") {
      if (!data.ticker?.trim())
        ctx.addIssue({ code: "custom", path: ["ticker"], message: "Required" });
      if (!data.quantity?.trim())
        ctx.addIssue({ code: "custom", path: ["quantity"], message: "Required" });
      if (!data.price?.trim())
        ctx.addIssue({ code: "custom", path: ["price"], message: "Required" });
    }
    if (data.type === "DIVIDEND") {
      if (!data.ticker?.trim())
        ctx.addIssue({ code: "custom", path: ["ticker"], message: "Required" });
      if (!data.amount?.trim())
        ctx.addIssue({ code: "custom", path: ["amount"], message: "Required" });
    }
    if (data.type === "CASH_IN" || data.type === "CASH_OUT") {
      if (!data.amount?.trim())
        ctx.addIssue({ code: "custom", path: ["amount"], message: "Required" });
    }
  });

const bulkSchema = z.object({ rows: z.array(rowSchema).min(1, "Add at least one row") });
type BulkFormValues = z.infer<typeof bulkSchema>;

function makeEmptyRow(): BulkFormValues["rows"][0] {
  return {
    type: "BUY",
    ticker: "",
    date: new Date().toISOString().split("T")[0],
    quantity: "",
    price: "",
    amount: "",
    fees: "0",
    currency: "EUR",
    notes: "",
  };
}

/** Format a numeric string with thousand separators for display in input fields */
function formatInputDisplay(val: string): string {
  if (!val) return val;
  const num = parseFloat(val.replace(/,/g, ""));
  if (!isFinite(num)) return val;
  // Show full precision with thousand separators (no compact notation in inputs)
  const parts = val.replace(/,/g, "").split(".");
  const intPart = parseInt(parts[0], 10);
  const formatted = new Intl.NumberFormat("en-US", { useGrouping: true }).format(intPart);
  return parts.length > 1 ? `${formatted}.${parts[1]}` : formatted;
}

/** Strip thousand separators back to raw number string */
function stripFormatting(val: string): string {
  return val.replace(/,/g, "");
}

interface BulkTransactionFormProps {
  depotId: string;
  onSubmitted?: () => void;
}

export function BulkTransactionForm({ depotId, onSubmitted }: BulkTransactionFormProps) {
  const [open, setOpen] = useState(false);
  const [successCount, setSuccessCount] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<BulkFormValues>({
    resolver: zodResolver(bulkSchema),
    defaultValues: { rows: [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()] },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "rows",
  });
  const watchedRows = useWatch({ control: form.control, name: "rows" });

  const { isSubmitting } = form.formState;

  async function onSubmit(data: BulkFormValues) {
    setSubmitError(null);
    setSuccessCount(null);

    // Convert string fields to API payload shape (strip commas from formatted values)
    const rows = data.rows.map((row) => {
      const base: Record<string, unknown> = {
        type: row.type,
        date: row.date,
        currency: row.currency.toUpperCase(),
        notes: row.notes || undefined,
      };
      if (row.type === "BUY" || row.type === "SELL") {
        base.ticker = row.ticker;
        base.quantity = parseFloat(stripFormatting(row.quantity || "0"));
        base.price = parseFloat(stripFormatting(row.price || "0"));
        base.fees = parseFloat(stripFormatting(row.fees || "0"));
      } else if (row.type === "DIVIDEND") {
        base.ticker = row.ticker;
        base.price = parseFloat(stripFormatting(row.amount || "0"));
        base.fees = parseFloat(stripFormatting(row.fees || "0"));
      } else {
        // CASH_IN, CASH_OUT
        base.price = parseFloat(stripFormatting(row.amount || "0"));
      }
      return base;
    });

    const response = await fetch(`/api/depots/${depotId}/transactions/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });

    if (!response.ok) {
      let message = "Failed to submit transactions";
      try {
        const json = await response.json();
        message = json.error ?? json.message ?? message;
      } catch {
        /* ignore */
      }
      setSubmitError(message);
      return;
    }

    const result = await response.json();
    setSuccessCount(result.created as number);

    // Reset to 3 blank rows (repeat-entry pattern)
    form.reset({ rows: [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()] });
    onSubmitted?.();
  }

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (!v) {
      form.reset({ rows: [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()] });
      setSuccessCount(null);
      setSubmitError(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <PlusIcon className="mr-2 h-4 w-4" />
          Bulk Entry
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Bulk Transaction Entry</DialogTitle>
        </DialogHeader>

        {successCount !== null && (
          <div className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">
            {successCount} transaction{successCount !== 1 ? "s" : ""} added. Add more or close.
          </div>
        )}
        {submitError && (
          <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {submitError}
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
          {/* Column headers */}
          <div className="grid grid-cols-[90px_80px_110px_80px_80px_60px_60px_1fr_32px] gap-1 px-1 text-xs text-muted-foreground">
            <span>Type</span>
            <span>Ticker</span>
            <span>Date</span>
            <span>Qty</span>
            <span>Price/Amt</span>
            <span>Fees</span>
            <span>Curr</span>
            <span>Notes</span>
            <span />
          </div>

          {/* Rows */}
          {fields.map((field, i) => {
            const type = watchedRows[i]?.type;
            const showTicker = type === "BUY" || type === "SELL" || type === "DIVIDEND";
            const showQty = type === "BUY" || type === "SELL";
            const showPrice = type === "BUY" || type === "SELL";
            const showAmount = type === "CASH_IN" || type === "CASH_OUT" || type === "DIVIDEND";
            const errs = form.formState.errors.rows?.[i];

            return (
              <div
                key={field.id}
                className="grid grid-cols-[90px_80px_110px_80px_80px_60px_60px_1fr_32px] items-start gap-1"
              >
                {/* Type */}
                <div>
                  <Select
                    value={type}
                    onValueChange={(v) =>
                      form.setValue(`rows.${i}.type`, v as BulkFormValues["rows"][0]["type"], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BUY">BUY</SelectItem>
                      <SelectItem value="SELL">SELL</SelectItem>
                      <SelectItem value="CASH_IN">CASH IN</SelectItem>
                      <SelectItem value="CASH_OUT">CASH OUT</SelectItem>
                      <SelectItem value="DIVIDEND">DIVIDEND</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Ticker */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.ticker`)}
                    placeholder={showTicker ? "AAPL" : "—"}
                    disabled={!showTicker}
                    className={`h-8 text-xs ${errs?.ticker ? "border-destructive" : ""}`}
                    onBlur={(e) => form.setValue(`rows.${i}.ticker`, e.target.value.toUpperCase())}
                  />
                  {errs?.ticker && (
                    <p className="mt-0.5 text-[10px] text-destructive">{errs.ticker.message}</p>
                  )}
                </div>

                {/* Date */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.date`)}
                    type="date"
                    className={`h-8 text-xs ${errs?.date ? "border-destructive" : ""}`}
                  />
                  {errs?.date && (
                    <p className="mt-0.5 text-[10px] text-destructive">{errs.date.message}</p>
                  )}
                </div>

                {/* Quantity (BUY/SELL only) */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.quantity`)}
                    type="text"
                    inputMode="decimal"
                    placeholder={showQty ? "0" : "—"}
                    disabled={!showQty}
                    className={`h-8 text-xs ${errs?.quantity ? "border-destructive" : ""}`}
                    onBlur={(e) => {
                      form.setValue(`rows.${i}.quantity`, formatInputDisplay(e.target.value));
                    }}
                    onFocus={(e) => {
                      form.setValue(`rows.${i}.quantity`, stripFormatting(e.target.value));
                    }}
                  />
                  {errs?.quantity && (
                    <p className="mt-0.5 text-[10px] text-destructive">{errs.quantity.message}</p>
                  )}
                </div>

                {/* Price (BUY/SELL) or Amount (CASH/DIVIDEND) */}
                <div>
                  {showPrice && (
                    <>
                      <Input
                        {...form.register(`rows.${i}.price`)}
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        className={`h-8 text-xs ${errs?.price ? "border-destructive" : ""}`}
                        onBlur={(e) => {
                          form.setValue(`rows.${i}.price`, formatInputDisplay(e.target.value));
                        }}
                        onFocus={(e) => {
                          form.setValue(`rows.${i}.price`, stripFormatting(e.target.value));
                        }}
                      />
                      {errs?.price && (
                        <p className="mt-0.5 text-[10px] text-destructive">{errs.price.message}</p>
                      )}
                    </>
                  )}
                  {showAmount && (
                    <>
                      <Input
                        {...form.register(`rows.${i}.amount`)}
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        className={`h-8 text-xs ${errs?.amount ? "border-destructive" : ""}`}
                        onBlur={(e) => {
                          form.setValue(`rows.${i}.amount`, formatInputDisplay(e.target.value));
                        }}
                        onFocus={(e) => {
                          form.setValue(`rows.${i}.amount`, stripFormatting(e.target.value));
                        }}
                      />
                      {errs?.amount && (
                        <p className="mt-0.5 text-[10px] text-destructive">{errs.amount.message}</p>
                      )}
                    </>
                  )}
                </div>

                {/* Fees */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.fees`)}
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    className="h-8 text-xs"
                    onBlur={(e) => {
                      form.setValue(`rows.${i}.fees`, formatInputDisplay(e.target.value));
                    }}
                    onFocus={(e) => {
                      form.setValue(`rows.${i}.fees`, stripFormatting(e.target.value));
                    }}
                  />
                </div>

                {/* Currency */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.currency`)}
                    placeholder="EUR"
                    maxLength={3}
                    className={`h-8 text-xs ${errs?.currency ? "border-destructive" : ""}`}
                    onBlur={(e) =>
                      form.setValue(`rows.${i}.currency`, e.target.value.toUpperCase())
                    }
                  />
                  {errs?.currency && (
                    <p className="mt-0.5 text-[10px] text-destructive">{errs.currency.message}</p>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <Input
                    {...form.register(`rows.${i}.notes`)}
                    placeholder="Optional"
                    className="h-8 text-xs"
                  />
                </div>

                {/* Remove row */}
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => remove(i)}
                    disabled={fields.length === 1}
                    aria-label="Remove row"
                  >
                    <Trash2Icon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}

          {/* Add row + Submit */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append(makeEmptyRow())}
              disabled={fields.length >= 20}
            >
              <PlusIcon className="mr-1 h-4 w-4" />
              Add Row
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Submitting..."
                : `Submit ${fields.length} Transaction${fields.length !== 1 ? "s" : ""}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
