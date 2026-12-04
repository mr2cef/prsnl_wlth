import { cn } from "@/lib/utils";

/** One choice out of a few, e.g. a chart range. Buttons share one border. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
  className,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group, e.g. "Time range". */
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex h-7 overflow-hidden rounded-md border border-border-strong",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          disabled={disabled}
          onClick={() => onChange(option)}
          className={cn(
            "border-l border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors first:border-l-0 hover:text-foreground focus-visible:relative focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
            option === value && "bg-secondary text-foreground",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
