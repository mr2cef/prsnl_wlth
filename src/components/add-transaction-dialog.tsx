'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PlusIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TickerSearchInput, StockSearchResult } from '@/components/ticker-search-input';
import { exchangeToCurrency } from '@/lib/stock/exchange-currency';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Zod v4 + @hookform/resolvers v5: avoid .default() on schema fields to prevent
// "string | undefined" vs "string" mismatch between the Resolver generic and the
// useForm<FormValues> generic. Default values are provided via useForm defaultValues.
// Numeric fields stay as strings; parseFloat() conversion happens in onSubmit.
const formSchema = z.object({
  type: z.enum(['BUY', 'SELL', 'CASH_IN', 'CASH_OUT', 'DIVIDEND']),
  ticker: z.string().max(20).optional(),
  date: z.string().min(1, 'Required'),
  quantity: z.string().optional().refine(
    (v) => v == null || v === '' || (!Number.isNaN(parseFloat(v)) && parseFloat(v) > 0),
    'Must be positive',
  ),
  price: z.string().optional().refine(
    (v) => v == null || v === '' || (!Number.isNaN(parseFloat(v)) && parseFloat(v) > 0),
    'Must be positive',
  ),
  amount: z.string().optional().refine(
    (v) => v == null || v === '' || (!Number.isNaN(parseFloat(v)) && parseFloat(v) > 0),
    'Must be positive',
  ),
  fees: z.string().refine(
    (v) => v === '' || (!Number.isNaN(parseFloat(v)) && parseFloat(v) >= 0),
    'Must be >= 0',
  ),
  currency: z.string().length(3, 'Must be 3 letters'),
  notes: z.string().max(500).optional(),
}).superRefine((data, ctx) => {
  if (data.type === 'BUY' || data.type === 'SELL') {
    if (!data.ticker || data.ticker.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['ticker'], message: 'Required for BUY/SELL' });
    }
    if (!data.quantity || data.quantity === '') {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Required for BUY/SELL' });
    }
    if (!data.price || data.price === '') {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'Required for BUY/SELL' });
    }
  }
  if (data.type === 'DIVIDEND') {
    if (!data.ticker || data.ticker.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['ticker'], message: 'Required for DIVIDEND' });
    }
    if (!data.amount || data.amount === '') {
      ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount required for DIVIDEND' });
    }
  }
  if (data.type === 'CASH_IN' || data.type === 'CASH_OUT') {
    if (!data.amount || data.amount === '') {
      ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount required' });
    }
  }
});

type FormValues = z.infer<typeof formSchema>;

interface AddTransactionDialogProps {
  depotId: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  onAdded?: (ticker?: string) => void;
  // Edit mode props
  mode?: 'add' | 'edit';
  initialValues?: Partial<FormValues> & { id?: string };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddTransactionDialog({
  depotId,
  sellOptions,
  onAdded,
  mode = 'add',
  initialValues,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AddTransactionDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [quickAddSuccess, setQuickAddSuccess] = useState(false);
  const router = useRouter();

  const isEdit = mode === 'edit' && !!initialValues?.id;
  const isOpen = controlledOpen ?? internalOpen;
  const setIsOpen = controlledOnOpenChange ?? setInternalOpen;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ticker: '',
      type: 'BUY',
      date: new Date().toISOString().split('T')[0],
      quantity: '',
      price: '',
      amount: '',
      fees: '0',
      currency: 'EUR',
      notes: '',
    },
  });

  // Pre-fill form when opening in edit mode
  useEffect(() => {
    if (isOpen && isEdit && initialValues) {
      form.reset({
        type: (initialValues.type as FormValues['type']) ?? 'BUY',
        ticker: initialValues.ticker ?? '',
        date: initialValues.date ?? new Date().toISOString().split('T')[0],
        quantity: initialValues.quantity ?? '',
        price: initialValues.price ?? '',
        amount: initialValues.amount ?? '',
        fees: initialValues.fees ?? '0',
        currency: initialValues.currency ?? 'EUR',
        notes: initialValues.notes ?? '',
      });
    }
  }, [isOpen, isEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  const { isSubmitting } = form.formState;
  const transactionType = form.watch('type');

  // Field visibility derived values
  const showTickerField = transactionType === 'BUY' || transactionType === 'SELL' || transactionType === 'DIVIDEND';
  const showQuantityField = transactionType === 'BUY' || transactionType === 'SELL';
  const showPriceField = transactionType === 'BUY' || transactionType === 'SELL';
  const showAmountField = transactionType === 'CASH_IN' || transactionType === 'CASH_OUT' || transactionType === 'DIVIDEND';
  const showFeesField = transactionType === 'BUY' || transactionType === 'SELL';

  // Reset stale fields when type changes (only in add mode)
  useEffect(() => {
    if (isEdit) return;
    if (transactionType === 'CASH_IN' || transactionType === 'CASH_OUT') {
      form.setValue('ticker', '');
      form.setValue('quantity', '');
      form.setValue('price', '');
    } else if (transactionType === 'DIVIDEND') {
      form.setValue('quantity', '');
      form.setValue('price', '');
    } else if (transactionType === 'BUY' || transactionType === 'SELL') {
      form.setValue('amount', '');
    }
  }, [transactionType, form, isEdit]);

  async function onSubmit(data: FormValues) {
    if (isEdit) {
      // Edit mode: PUT to individual transaction endpoint
      const payload: Record<string, unknown> = {
        date: data.date,
        currency: data.currency,
        notes: data.notes,
      };

      if (data.type === 'BUY' || data.type === 'SELL') {
        payload.quantity = parseFloat(data.quantity || '0');
        payload.price = parseFloat(data.price || '0');
        payload.fees = parseFloat(data.fees || '0');
      } else if (data.type === 'DIVIDEND') {
        payload.price = parseFloat(data.amount || '0');
      } else {
        payload.price = parseFloat(data.amount || '0');
      }

      const response = await fetch(`/api/depots/${depotId}/transactions/${initialValues!.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let message = 'Failed to update transaction';
        try {
          const json = await response.json();
          message = json.error ?? json.message ?? message;
        } catch {
          // ignore parse error
        }
        form.setError('root', { message });
        return;
      }

      setIsOpen(false);
      router.refresh();
      return;
    }

    // Add mode: POST
    const payload: Record<string, unknown> = {
      type: data.type,
      date: data.date,
      currency: data.currency,
      notes: data.notes,
    };

    if (data.type === 'BUY' || data.type === 'SELL') {
      payload.ticker = data.ticker;
      payload.quantity = parseFloat(data.quantity || '0');
      payload.price = parseFloat(data.price || '0');
      payload.fees = parseFloat(data.fees || '0');
    } else if (data.type === 'DIVIDEND') {
      payload.ticker = data.ticker;
      payload.price = parseFloat(data.amount || '0'); // amount -> price in API
    } else {
      // CASH_IN, CASH_OUT
      payload.price = parseFloat(data.amount || '0'); // amount -> price in API
    }

    const response = await fetch(`/api/depots/${depotId}/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let message = 'Failed to add transaction';
      try {
        const json = await response.json();
        message = json.error ?? json.message ?? message;
      } catch {
        // ignore parse error
      }
      form.setError('root', { message });
      return;
    }

    // Quick-add repeat: keep type, ticker, currency, date pre-filled; clear numeric fields
    const keepType = data.type;
    const keepTicker = data.ticker;
    const keepCurrency = data.currency;
    const keepDate = data.date;
    form.reset({
      type: keepType,
      ticker: keepTicker ?? '',
      date: keepDate,
      quantity: '',
      price: '',
      amount: '',
      fees: '0',
      currency: keepCurrency,
      notes: '',
    });

    // Brief success flash
    setQuickAddSuccess(true);
    setTimeout(() => setQuickAddSuccess(false), 1500);

    onAdded?.(data.ticker);
    router.refresh();
  }

  return (
    <Dialog open={isOpen} onOpenChange={(v) => { setIsOpen(v); if (!v) { form.reset(); setQuickAddSuccess(false); } }}>
      {/* Only show trigger button in add mode */}
      {!isEdit && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Transaction
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Transaction' : 'Add Transaction'}</DialogTitle>
        </DialogHeader>

        {quickAddSuccess && (
          <div className="bg-green-500/10 text-green-600 text-sm px-3 py-2 rounded-md">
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
                          <Input readOnly value={field.value ?? ''} className="bg-muted" />
                        ) : (
                          <TickerSearchInput
                            value={field.value ?? ''}
                            onChange={field.onChange}
                            onSelect={(result: StockSearchResult) => {
                              form.setValue('ticker', result.symbol, { shouldValidate: true });
                              const currency = exchangeToCurrency(result.exchange);
                              if (currency) form.setValue('currency', currency);
                              if (transactionType === 'BUY' || transactionType === 'SELL') {
                                form.setFocus('quantity');
                              }
                            }}
                            mode={transactionType as 'BUY' | 'SELL' | 'DIVIDEND'}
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
                  <FormItem className={showTickerField ? '' : 'col-span-2'}>
                    <FormLabel>Type</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={isEdit}
                    >
                      <FormControl>
                        <SelectTrigger className={isEdit ? 'bg-muted' : ''}>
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
            <div className={`grid gap-4 ${showQuantityField ? 'grid-cols-3' : 'grid-cols-2'}`}>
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
                        <Input
                          type="number"
                          step="any"
                          placeholder="0"
                          {...field}
                        />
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
                        <Input
                          type="number"
                          step="any"
                          placeholder="0.00"
                          {...field}
                        />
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
                        <Input
                          type="number"
                          step="any"
                          placeholder="0"
                          {...field}
                        />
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
                    Notes{' '}
                    <span className="text-muted-foreground text-xs">(optional)</span>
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
              <p className="text-destructive text-sm">
                {form.formState.errors.root.message}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting
                ? (isEdit ? 'Saving...' : 'Adding...')
                : (isEdit ? 'Save Changes' : 'Add Transaction')}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
