import { Share, SquarePlus } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_NAME } from "@/lib/app-meta";

/** Safari on iOS has no install dialog, so this explains the two taps. */
export function IosInstallDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Install {APP_NAME}</DialogTitle>
          <DialogDescription>
            Add the app to your home screen. It then opens full screen, without the browser bar.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3 text-sm">
          <li className="flex items-center gap-3">
            <Share className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              Tap <span className="font-medium">Share</span> in the browser bar.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <SquarePlus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              Choose <span className="font-medium">Add to Home Screen</span>, then tap{" "}
              <span className="font-medium">Add</span>.
            </span>
          </li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}
