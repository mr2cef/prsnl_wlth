"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { FormProvider, useFieldArray, useForm, useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";

import { FormError, FormSuccess } from "@/components/form-message";
import { TransactionTypeSelect } from "@/components/transaction-type-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api-client";
import {
  emptyTransactionForm,
  stripFormatting,
  toTransactionPayload,
  transactionFields,
  TransactionFormSchema,
  withThousandSeparators,
  type TransactionFormValues,
} from "@/lib/transaction-form";
import { cn } from "@/lib/utils";

const bulkSchema = z.object({
  rows: z.array(TransactionFormSchema).min(1, "Add at least one row"),
});
type BulkFormValues = z.infer<typeof bulkSchema>;

const COLUMNS = "grid grid-cols-[90px_80px_110px_80px_80px_60px_60px_1fr_32px] gap-1";

const blankRows = () => [emptyTransactionForm(), emptyTransactionForm(), emptyTransactionForm()];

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

        <FormSuccess
          message={
            successCount !== null &&
            `${successCount} transaction${successCount !== 1 ? "s" : ""} added. Add more or close.`
          }
        />
        <FormError message={submitError} />

        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            {/* Column headers */}
            <div className={cn(COLUMNS, "px-1 text-xs text-muted-foreground")}>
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

            {fields.map((field, i) => {
              const type = watchedRows[i]?.type ?? "BUY";
              const show = transactionFields(type);
              const cell = (
                name: BulkField,
                props: Omit<React.ComponentProps<typeof BulkCell>, "name" | "error"> = {},
              ) => (
                <BulkCell
                  name={`rows.${i}.${name}` as const}
                  error={form.formState.errors.rows?.[i]?.[name]?.message}
                  {...props}
                />
              );

              return (
                <div key={field.id} className={cn(COLUMNS, "items-start")}>
                  <TransactionTypeSelect
                    value={type}
                    onChange={(v) => form.setValue(`rows.${i}.type`, v, { shouldValidate: true })}
                    className="h-8 text-xs"
                  />
                  {cell("ticker", {
                    placeholder: show.ticker ? "AAPL" : "—",
                    disabled: !show.ticker,
                    format: "uppercase",
                  })}
                  {cell("date", { type: "date" })}
                  {cell("quantity", {
                    placeholder: show.quantity ? "0" : "—",
                    disabled: !show.quantity,
                    format: "number",
                  })}
                  {cell(show.price ? "price" : "amount", { placeholder: "0.00", format: "number" })}
                  {cell("fees", {
                    placeholder: show.fees ? "0" : "—",
                    disabled: !show.fees,
                    format: "number",
                  })}
                  {cell("currency", { placeholder: "EUR", maxLength: 3, format: "uppercase" })}
                  {cell("notes", { placeholder: "Optional" })}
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
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}

type BulkField = Exclude<keyof TransactionFormValues, "type">;

/**
 * One input of a row, registered with the surrounding form. Numbers show thousand
 * separators except while being edited.
 */
function BulkCell({
  name,
  error,
  format,
  className,
  ...input
}: {
  name: `rows.${number}.${BulkField}`;
  error?: string;
  format?: "number" | "uppercase";
} & React.ComponentProps<typeof Input>) {
  const { register, setValue, formState } = useFormContext<BulkFormValues>();
  const field = register(name);
  // After a failed submit, revalidate as the user corrects values
  const set = (value: string) => setValue(name, value, { shouldValidate: formState.isSubmitted });
  const reformat = (value: string, editing: boolean) => {
    if (format === "uppercase" && !editing) set(value.toUpperCase());
    if (format === "number") set(editing ? stripFormatting(value) : withThousandSeparators(value));
  };
  return (
    <div>
      <Input
        {...field}
        {...(format === "number" && { type: "text", inputMode: "decimal" as const })}
        {...input}
        className={cn("h-8 text-xs", error && "border-destructive", className)}
        onFocus={(e) => reformat(e.target.value, true)}
        onBlur={(e) => {
          reformat(e.target.value, false);
          void field.onBlur(e);
        }}
      />
      {error && <p className="mt-0.5 text-[10px] text-destructive">{error}</p>}
    </div>
  );
}
