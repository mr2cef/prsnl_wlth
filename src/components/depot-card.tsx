import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Lock, Users } from "lucide-react";

interface DepotCardProps {
  id: string;
  name: string;
  description?: string | null;
  isPublic: boolean;
  currency: string;
  ownerName?: string | null;
  isOwner: boolean;
  isShared?: boolean;
  transactionCount?: number;
}

export function DepotCard({
  id,
  name,
  description,
  isPublic,
  currency,
  ownerName,
  isOwner,
  isShared = false,
  transactionCount = 0,
}: DepotCardProps) {
  return (
    <Link href={`/depots/${id}`} className="block">
      <Card className="hover:bg-accent/30 transition-colors cursor-pointer h-full">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base leading-snug">{name}</CardTitle>
            <Badge
              variant={isPublic ? "outline" : "secondary"}
              className="shrink-0 flex items-center gap-1 text-xs"
            >
              {isPublic ? (
                <><Globe className="h-3 w-3" /> Public</>
              ) : isShared ? (
                <><Users className="h-3 w-3" /> Shared</>
              ) : (
                <><Lock className="h-3 w-3" /> Private</>
              )}
            </Badge>
          </div>
          {!isOwner && ownerName && (
            <p className="text-xs text-muted-foreground">by {ownerName}</p>
          )}
        </CardHeader>
        <CardContent>
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{description}</p>
          )}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{currency}</span>
            <span>{transactionCount} transaction{transactionCount !== 1 ? "s" : ""}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
