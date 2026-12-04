import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "border-border-strong text-muted-foreground",
  warn: "border-warn/40 text-warn",
  error: "border-destructive/40 text-destructive",
};

type TagTone = keyof typeof TONES;

/**
 * Small outlined label (transaction type, visibility, status). Neutral by default;
 * color only for a problem with the data (warn, error), never for gain or loss.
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
