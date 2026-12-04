"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";

import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { exchangeToCurrency } from "@/lib/stock/exchange-currency";
import {
  emptyTransactionForm,
  toTransactionPayload,
  toTransactionUpdatePayload,
  TransactionFormSchema,
  type TransactionFormValues,
} from "@/lib/transaction-form";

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

  // Field visibility derived values
  const showTickerField =
    transactionType === "BUY" || transactionType === "SELL" || transactionType === "DIVIDEND";
  const showQuantityField = transactionType === "BUY" || transactionType === "SELL";
  const showPriceField = transactionType === "BUY" || transactionType === "SELL";
  const showAmountField =
    transactionType === "CASH_IN" ||
    transactionType === "CASH_OUT" ||
    transactionType === "DIVIDEND";
  const showFeesField = transactionType === "BUY" || transactionType === "SELL";

  // Reset stale fields when type changes (only in add mode)
  useEffect(() => {
    if (isEdit) return;
    if (transactionType === "CASH_IN" || transactionType === "CASH_OUT") {
      form.setValue("ticker", "");
      form.setValue("quantity", "");
      form.setValue("price", "");
    } else if (transactionType === "DIVIDEND") {
      form.setValue("quantity", "");
      form.setValue("price", "");
    } else if (transactionType === "BUY" || transactionType === "SELL") {
      form.setValue("amount", "");
    }
  }, [transactionType, form, isEdit]);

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

        {quickAddSuccess && (
          <div className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">
            Transaction added! Add another or close.
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Row 1: Ticker (conditional) | Type */}
            <div className="grid grid-cols-2 gap-4">
              {showTickerField && (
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
                              if (transactionType === "BUY" || transactionType === "SELL") {
                                form.setFocus("quantity");
                              }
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
                  <FormItem className={showTickerField ? "" : "col-span-2"}>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} disabled={isEdit}>
                      <FormControl>
                        <SelectTrigger className={isEdit ? "bg-muted" : ""}>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="BUY">BUY</SelectItem>
                        <SelectItem value="SELL">SELL</SelectItem>
                        <SelectItem value="CASH_IN">CASH IN</SelectItem>
                        <SelectItem value="CASH_OUT">CASH OUT</SelectItem>
                        <SelectItem value="DIVIDEND">DIVIDEND</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 2: Date | (Quantity + Price for BUY/SELL) | (Amount for CASH/DIVIDEND) */}
            <div className={`grid gap-4 ${showQuantityField ? "grid-cols-3" : "grid-cols-2"}`}>
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {showQuantityField && (
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity</FormLabel>
                      <FormControl>
                        <Input type="number" step="any" placeholder="0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {showPriceField && (
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price</FormLabel>
                      <FormControl>
                        <Input type="number" step="any" placeholder="0.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {showAmountField && (
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount</FormLabel>
                      <FormControl>
                        <Input type="number" step="any" placeholder="0.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Row 3: Fees | Currency (fees only for BUY/SELL) */}
            {showFeesField && (
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fees"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fees</FormLabel>
                      <FormControl>
                        <Input type="number" step="any" placeholder="0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="EUR"
                          maxLength={3}
                          {...field}
                          onBlur={(e) => {
                            field.onChange(e.target.value.toUpperCase());
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Currency row for CASH/DIVIDEND types (no fees) */}
            {!showFeesField && (
              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="EUR"
                        maxLength={3}
                        {...field}
                        onBlur={(e) => {
                          field.onChange(e.target.value.toUpperCase());
                          field.onBlur();
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Notes */}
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

            {/* Root error */}
            {form.formState.errors.root && (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            )}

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
