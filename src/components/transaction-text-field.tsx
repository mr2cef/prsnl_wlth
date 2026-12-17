import { useFormContext } from "react-hook-form";

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { TransactionFormValues } from "@/lib/transaction-form";

export const NUMBER_INPUT = { type: "number", step: "any", placeholder: "0.00" } as const;

/** A labelled input bound to a field of the surrounding form. */
export function TransactionTextField({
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
