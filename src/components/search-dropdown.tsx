import type { ReactNode } from "react";

interface SearchDropdownProps<T> {
  searching: boolean;
  results: T[];
  emptyText: string;
  /** Shown instead of the results when the search failed. */
  error?: string;
  itemKey: (item: T) => string;
  onSelect: (item: T) => void;
  disabled?: (item: T) => boolean;
  children: (item: T) => ReactNode;
}

/** Results below a search input; place it in a `relative` container with the input. */
export function SearchDropdown<T>({
  searching,
  results,
  emptyText,
  error,
  itemKey,
  onSelect,
  disabled,
  children,
}: SearchDropdownProps<T>) {
  return (
    <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
      {searching ? (
        <div className="px-4 py-3 text-sm text-muted-foreground">Searching...</div>
      ) : error ? (
        <div className="px-4 py-3 text-sm text-destructive">{error}</div>
      ) : results.length === 0 ? (
        <div className="px-4 py-3 text-sm text-muted-foreground">{emptyText}</div>
      ) : (
        <ul>
          {results.map((item) => (
            <li key={itemKey(item)}>
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-accent/50 disabled:opacity-50"
                disabled={disabled?.(item)}
                // Keeps the focus in the input, whose blur would close the dropdown first
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelect(item)}
              >
                {children(item)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
