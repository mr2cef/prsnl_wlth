import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TRANSACTION_TYPES,
  transactionTypeLabel,
  type TransactionType,
} from "@/lib/transaction-form";

/** Select of the five transaction types. Extra props (id, aria-*) go to the trigger. */
export function TransactionTypeSelect({
  value,
  onChange,
  disabled,
  className,
  ...triggerProps
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
  disabled?: boolean;
  className?: string;
} & Omit<React.ComponentProps<typeof SelectTrigger>, "onChange">) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as TransactionType)} disabled={disabled}>
      <SelectTrigger className={className} {...triggerProps}>
        <SelectValue placeholder="Select type" />
      </SelectTrigger>
      <SelectContent>
        {TRANSACTION_TYPES.map((type) => (
          <SelectItem key={type} value={type}>
            {transactionTypeLabel(type)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
