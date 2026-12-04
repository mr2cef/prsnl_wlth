import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "border-border-strong text-muted-foreground",
  gain: "border-gain/40 text-gain",
  loss: "border-loss/40 text-loss",
  warn: "border-warn/40 text-warn",
  brand: "border-brand/50 text-brand",
};

export type TagTone = keyof typeof TONES;

/**
 * Small outlined label (transaction type, visibility, status). Color only where the
 * tone itself carries meaning; everything else stays neutral.
 */
export function Tag({
  tone = "neutral",
  className,
  children,
}: {
  tone?: TagTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("h-5 rounded-sm px-1.5 text-[11px] font-medium", TONES[tone], className)}
    >
      {children}
    </Badge>
  );
}
