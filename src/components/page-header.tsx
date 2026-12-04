import { cn } from "@/lib/utils";

/** Page title with optional subtitle and actions on the right. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div>
        <h1 className="text-[22px] leading-tight font-semibold text-foreground">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Section title with optional actions on the right. */
export function SectionHeader({
  title,
  actions,
  className,
}: {
  title: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {actions}
    </div>
  );
}

/** Small uppercase heading above a group of cards, e.g. "My depots". */
export function GroupLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "text-[11px] font-semibold tracking-wider text-muted-foreground uppercase",
        className,
      )}
    >
      {children}
    </h2>
  );
}
