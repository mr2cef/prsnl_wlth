"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm, useFormContext, useWatch } from "react-hook-form";

import { FormError, FormSuccess } from "@/components/form-message";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
import { TransactionTypeSelect } from "@/components/transaction-type-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

type FormValues = TransactionFormValues;

interface AddTransactionDialogProps {
  depotId: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  onAdded?: (ticker?: string) => void;
  onEdited?: () => void;
  // Edit mode props
  mode?: "add" | "edit";
  initialValues?: Partial<FormValues> & { id?: string };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddTransactionDialog({
  depotId,
  sellOptions,
  onAdded,
  onEdited,
  mode = "add",
  initialValues,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AddTransactionDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [quickAddSuccess, setQuickAddSuccess] = useState(false);

  const isEdit = mode === "edit" && !!initialValues?.id;
  const isOpen = controlledOpen ?? internalOpen;
  const setIsOpen = controlledOnOpenChange ?? setInternalOpen;

  const form = useForm<FormValues>({
    resolver: zodResolver(TransactionFormSchema),
    defaultValues: emptyTransactionForm(),
  });

  // Pre-fill form when dialog opens (edit mode or add mode with provided initialValues)
  useEffect(() => {
    if (isOpen && initialValues) {
      const { id: _id, ...values } = initialValues;
      form.reset(emptyTransactionForm(values));
    }
  }, [isOpen, isEdit]); // eslint-disable-line react-hooks/exhaustive-deps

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

  async function onSubmit(data: FormValues) {
    try {
      if (isEdit && initialValues?.id) {
        await api.transactions.update(depotId, initialValues.id, toTransactionUpdatePayload(data));
        setIsOpen(false);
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
    <Dialog
      open={isOpen}
      onOpenChange={(v) => {
        setIsOpen(v);
        if (!v) {
          form.reset();
          setQuickAddSuccess(false);
        }
      }}
    >
      {/* Only show trigger button in add mode */}
      {!isEdit && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <PlusIcon className="mr-2 h-4 w-4" />
            Add Transaction
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Transaction" : "Add Transaction"}</DialogTitle>
        </DialogHeader>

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
              <TextField
                name="currency"
                label="Currency"
                placeholder="EUR"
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
                  ? "Save Changes"
                  : "Add Transaction"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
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
  const { control } = useFormContext<FormValues>();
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
