import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import {
  stripFormatting,
  withThousandSeparators,
  type BulkTransactionFormValues,
  type TransactionFormValues,
} from "@/lib/transaction-form";
import { cn } from "@/lib/utils";

export type BulkField = Exclude<keyof TransactionFormValues, "type">;

/**
 * One input of a row, registered with the surrounding form. Numbers show thousand
 * separators except while being edited.
 */
export function BulkCell({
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
  const { register, setValue, formState } = useFormContext<BulkTransactionFormValues>();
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
