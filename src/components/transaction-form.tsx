"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useFormContext, useWatch } from "react-hook-form";

import { FormError, FormSuccess } from "@/components/form-message";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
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
import { exchangeToCurrency } from "@/lib/stock/exchange-currency";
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
  sellOptions: Array<{ symbol: string; quantity: string }>;
  /** Edits this transaction instead of adding one. */
  transactionId?: string;
  initialValues?: Partial<TransactionFormValues>;
  /** After each add; the form stays open for the next one. */
  onAdded?: (ticker?: string) => void;
  onEdited?: () => void;
}

/** Adds or edits one transaction. Starts from `initialValues` when it mounts. */
export function TransactionForm({
  depotId,
  sellOptions,
  transactionId,
  initialValues,
  onAdded,
  onEdited,
}: TransactionFormProps) {
  const [quickAddSuccess, setQuickAddSuccess] = useState(false);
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

  async function onSubmit(data: TransactionFormValues) {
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

    // Brief success flash
    setQuickAddSuccess(true);
    setTimeout(() => setQuickAddSuccess(false), 1500);

    onAdded?.(data.ticker);
  }

  return (
    <>
      <FormSuccess message={quickAddSuccess && "Transaction added! Add another or close."} />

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
                            const currency = exchangeToCurrency(result.exchange);
                            if (currency) form.setValue("currency", currency);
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
            <TextField name="date" label="Date" type="date" />
            {fields.quantity && (
              <TextField name="quantity" label="Quantity" {...NUMBER} placeholder="0" />
            )}
            {fields.price && <TextField name="price" label="Price" {...NUMBER} />}
            {fields.amount && <TextField name="amount" label="Amount" {...NUMBER} />}
          </div>

          <div className={cn("grid gap-4", fields.fees && "grid-cols-2")}>
            {fields.fees && <TextField name="fees" label="Fees" {...NUMBER} placeholder="0" />}
            <TextField name="currency" label="Currency" placeholder="EUR" maxLength={3} uppercase />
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

const NUMBER = { type: "number", step: "any", placeholder: "0.00" } as const;

/** A labelled input bound to a field of the surrounding form. */
function TextField({
  name,
  label,
  uppercase,
  ...input
}: {
  name: "date" | "quantity" | "price" | "amount" | "fees" | "currency";
  label: string;
  /** Uppercases the value when the input loses focus. */
  uppercase?: boolean;
} & React.ComponentProps<typeof Input>) {
  const { control } = useFormContext<TransactionFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              value={field.value ?? ""}
              {...input}
              onBlur={(e) => {
                if (uppercase) field.onChange(e.target.value.toUpperCase());
                field.onBlur();
              }}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
