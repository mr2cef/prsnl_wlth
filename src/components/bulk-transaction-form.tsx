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
import { api, errorMessage } from "@/lib/api-client";
import {
  emptyTransactionForm,
  stripFormatting,
  toTransactionPayload,
  TransactionFormSchema,
  type TransactionFormValues,
} from "@/lib/transaction-form";

const bulkSchema = z.object({
  rows: z.array(TransactionFormSchema).min(1, "Add at least one row"),
});
type BulkFormValues = z.infer<typeof bulkSchema>;

const blankRows = () => [emptyTransactionForm(), emptyTransactionForm(), emptyTransactionForm()];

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
    defaultValues: { rows: blankRows() },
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

    const rows = data.rows.map(toTransactionPayload);

    let created: number;
    try {
      ({ created } = await api.transactions.createMany(depotId, rows));
    } catch (err) {
      setSubmitError(errorMessage(err, "Failed to submit transactions"));
      return;
    }
    setSuccessCount(created);

    // Reset to 3 blank rows (repeat-entry pattern)
    form.reset({ rows: blankRows() });
    onSubmitted?.();
  }

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (!v) {
      form.reset({ rows: blankRows() });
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
                      form.setValue(`rows.${i}.type`, v as TransactionFormValues["type"], {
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
              onClick={() => append(emptyTransactionForm())}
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
