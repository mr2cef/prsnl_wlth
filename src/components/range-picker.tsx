"use client";

import { Check, Ellipsis } from "lucide-react";

import { SegmentedControl } from "@/components/segmented-control";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MAIN_PRESETS, MORE_PRESETS, type RangePreset } from "@/lib/chart-range";
import { cn } from "@/lib/utils";

/** A preset or dates the user enters; the parent shows the date fields. */
export type RangeOption = RangePreset | "Custom";

const isMore = (option: RangeOption) => !(MAIN_PRESETS as readonly string[]).includes(option);

/** Time range of a chart: the common ones side by side, the others behind “⋯”. */
export function RangePicker<T extends RangeOption>({
  value,
  onChange,
  options,
  disabled,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  /** Ranges behind the menu besides the presets. */
  options?: readonly T[];
  disabled?: boolean;
  className?: string;
}) {
  const more = isMore(value);
  const item = (option: T) => (
    <DropdownMenuItem key={option} onSelect={() => onChange(option)}>
      <Check className={cn("h-4 w-4", option !== value && "invisible")} aria-hidden />
      {option === "Custom" ? "Custom dates" : option}
    </DropdownMenuItem>
  );

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <SegmentedControl
        label="Time range"
        options={MAIN_PRESETS as readonly RangeOption[] as readonly T[]}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={disabled}
          aria-label={more ? `More time ranges, ${value} selected` : "More time ranges"}
          className={cn(
            "inline-flex h-7 min-w-8 items-center justify-center rounded-md border border-border-strong px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
            more && "bg-secondary text-foreground",
          )}
        >
          {more ? value : <Ellipsis className="h-4 w-4" aria-hidden />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {(MORE_PRESETS as readonly RangeOption[] as readonly T[]).map(item)}
          {options && (
            <>
              <DropdownMenuSeparator />
              {options.map(item)}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
