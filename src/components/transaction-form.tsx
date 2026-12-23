"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FormError, FormSuccess } from "@/components/form-message";
import {
  TickerSearchInput,
  type HeldStock,
  type StockSearchResult,
} from "@/components/ticker-search-input";
import { NUMBER_INPUT, TransactionTextField } from "@/components/transaction-text-field";
import { TransactionTypeSelect } from "@/components/transaction-type-select";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import {
  emptyTransactionForm,
  toTransactionPayload,
  toTransactionUpdatePayload,
  transactionFields,
  TransactionFormSchema,
  type TransactionFormValues,
  type TransactionType,
} from "@/lib/transaction-form";
import { cn } from "@/lib/utils";

export interface TransactionFormProps {
  depotId: string;
  sellOptions: HeldStock[];
  /** Edits this transaction instead of adding one. */
  transactionId?: string;
  initialValues?: Partial<TransactionFormValues>;
  /** After each add; the form stays open for the next one. */
  onAdded?: (ticker?: string) => void;
  onEdited?: () => void;
  /** While saving; the dialog must not close then, or a failure is lost. */
  onBusyChange?: (busy: boolean) => void;
}

/** Adds or edits one transaction. Starts from `initialValues` when it mounts. */
export function TransactionForm({
  depotId,
  sellOptions,
  transactionId,
  initialValues,
  onAdded,
  onEdited,
  onBusyChange,
}: TransactionFormProps) {
  // Counts quick adds; each one restarts the success flash
  const [addedCount, setAddedCount] = useState(0);
  useEffect(() => {
    if (addedCount === 0) return;
    const timer = setTimeout(() => setAddedCount(0), 1500);
    return () => clearTimeout(timer);
  }, [addedCount]);
  const isEdit = transactionId != null;

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(TransactionFormSchema),
    defaultValues: emptyTransactionForm(initialValues),
  });

  const { isSubmitting } = form.formState;
  const transactionType = useWatch({ control: form.control, name: "type" });
  const fields = transactionFields(transactionType);

  // Clear inputs the new type does not have, so they do not reappear when switching back
  function handleTypeChange(type: TransactionType) {
    form.setValue("type", type, { shouldValidate: form.formState.isSubmitted });
    const next = transactionFields(type);
    for (const name of ["ticker", "quantity", "price", "amount"] as const) {
      if (!next[name]) form.setValue(name, "");
    }
  }

  /**
   * Suggests the currency a stock was bought in, else the one it is quoted in. Empty until
   * it is known and if it stays unknown: the form then asks instead of keeping the last one.
   */
  async function fillCurrency({ symbol, currency }: StockSearchResult) {
    form.setValue("currency", currency ?? "");
    if (currency) return;
    const stock = await api.stocks.get(symbol).catch(() => null);
    const { ticker, currency: entered } = form.getValues();
    if (stock?.quote?.currency && ticker === symbol && !entered) {
      form.setValue("currency", stock.quote.currency, {
        shouldValidate: form.formState.isSubmitted,
      });
    }
  }

  async function onSubmit(data: TransactionFormValues) {
    onBusyChange?.(true);
    try {
      if (transactionId != null) {
        await api.transactions.update(depotId, transactionId, toTransactionUpdatePayload(data));
        onEdited?.();
        return;
      }
      await api.transactions.create(depotId, toTransactionPayload(data));
    } catch (err) {
      const action = isEdit ? "update" : "add";
      form.setError("root", { message: errorMessage(err, `Failed to ${action} transaction`) });
      return;
    } finally {
      onBusyChange?.(false);
    }

    // Quick-add repeat: keep type, ticker, currency and date; clear the amounts
    form.reset(
      emptyTransactionForm({
        type: data.type,
        ticker: data.ticker ?? "",
        date: data.date,
        currency: data.currency,
      }),
    );

    setAddedCount((n) => n + 1);

    onAdded?.(data.ticker);
  }

  return (
    <>
      <FormSuccess message={addedCount > 0 && "Transaction added! Add another or close."} />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.ticker && (
              <FormField
                control={form.control}
                name="ticker"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ticker</FormLabel>
                    <FormControl>
                      {isEdit ? (
                        <Input readOnly value={field.value ?? ""} className="bg-muted" />
                      ) : (
                        <TickerSearchInput
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          onSelect={(result: StockSearchResult) => {
                            form.setValue("ticker", result.symbol, { shouldValidate: true });
                            void fillCurrency(result);
                            if (fields.quantity) form.setFocus("quantity");
                          }}
                          mode={transactionType as "BUY" | "SELL" | "DIVIDEND"}
                          sellOptions={sellOptions}
                          disabled={isSubmitting}
                        />
                      )}
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem className={cn(!fields.ticker && "col-span-2")}>
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <TransactionTypeSelect
                      value={field.value}
                      onChange={handleTypeChange}
                      disabled={isEdit}
                      className={cn(isEdit && "bg-muted")}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className={cn("grid gap-4", fields.quantity ? "grid-cols-3" : "grid-cols-2")}>
            <TransactionTextField name="date" label="Date" type="date" />
            {fields.quantity && (
              <TransactionTextField
                name="quantity"
                label="Quantity"
                {...NUMBER_INPUT}
                placeholder="0"
              />
            )}
            {fields.price && <TransactionTextField name="price" label="Price" {...NUMBER_INPUT} />}
            {fields.amount && (
              <TransactionTextField name="amount" label="Amount" {...NUMBER_INPUT} />
            )}
          </div>

          <div className={cn("grid gap-4", fields.fees && "grid-cols-2")}>
            {fields.fees && (
              <TransactionTextField name="fees" label="Fees" {...NUMBER_INPUT} placeholder="0" />
            )}
            <TransactionTextField
              name="currency"
              label="Currency"
              placeholder="e.g. EUR"
              maxLength={3}
              uppercase
            />
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Notes <span className="text-xs text-muted-foreground">(optional)</span>
                </FormLabel>
                <FormControl>
                  <Textarea rows={2} placeholder="Optional notes..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormError message={form.formState.errors.root?.message} />

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting
              ? isEdit
                ? "Saving..."
                : "Adding..."
              : isEdit
                ? "Save changes"
                : "Add transaction"}
          </Button>
        </form>
      </Form>
    </>
  );
}
