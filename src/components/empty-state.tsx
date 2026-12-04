/**
 * Says what is missing and offers the one action that fixes it.
 * Dashed frame so it never reads as a real panel with content.
 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-1.5 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center">
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
