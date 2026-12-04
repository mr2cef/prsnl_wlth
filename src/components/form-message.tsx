/** Error message in a form or dialog; renders nothing without a message. */
export function FormError({ message }: { message: React.ReactNode }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {message}
    </div>
  );
}

/** Confirmation after a successful action; renders nothing without a message. */
export function FormSuccess({ message }: { message: React.ReactNode }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="rounded-md border border-green-500/20 bg-green-500/10 px-3 py-2 text-sm text-green-600 dark:text-green-400"
    >
      {message}
    </div>
  );
}

/** A caveat that does not block the action; renders nothing without a message. */
export function FormWarning({ message }: { message: React.ReactNode }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="rounded-md border border-yellow-500/30 bg-yellow-500/10 px-3 py-2 text-sm text-yellow-700 dark:text-yellow-300"
    >
      {message}
    </div>
  );
}
