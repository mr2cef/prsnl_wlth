import { CircleAlert, CircleCheck, TriangleAlert, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const TONES = {
  error: {
    icon: CircleAlert,
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  success: { icon: CircleCheck, className: "border-gain/30 bg-gain/10 text-gain" },
  warning: { icon: TriangleAlert, className: "border-warn/30 bg-warn/10 text-warn" },
} satisfies Record<string, { icon: LucideIcon; className: string }>;

function FormMessage({ tone, message }: { tone: keyof typeof TONES; message: React.ReactNode }) {
  if (!message) return null;
  const { icon: Icon, className } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-2 rounded-md border px-3 py-2 text-sm", className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">{message}</div>
    </div>
  );
}

/** Error message in a form or dialog; renders nothing without a message. */
export function FormError({ message }: { message: React.ReactNode }) {
  return <FormMessage tone="error" message={message} />;
}

/** Confirmation after a successful action; renders nothing without a message. */
export function FormSuccess({ message }: { message: React.ReactNode }) {
  return <FormMessage tone="success" message={message} />;
}

/** A caveat that does not block the action; renders nothing without a message. */
export function FormWarning({ message }: { message: React.ReactNode }) {
  return <FormMessage tone="warning" message={message} />;
}
