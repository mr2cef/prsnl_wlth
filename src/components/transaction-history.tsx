"use client";

import { format } from "date-fns";
import { MoreVertical, DownloadIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, toastError } from "@/lib/api-client";

export interface TransactionRow {
  id: string;
  ticker: string | null; // null for CASH_IN/CASH_OUT
  type: string; // 'BUY' | 'SELL' | 'CASH_IN' | 'CASH_OUT' | 'DIVIDEND'
  date: string; // ISO string from DB
  quantity: string | null; // null for CASH_IN/CASH_OUT/DIVIDEND
  price: string; // always present: price/share or cash amount
  fees: string;
  currency: string;
  notes: string | null;
}

interface TransactionHistoryProps {
  transactions: TransactionRow[];
  depotId: string;
  depotName: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  /** Without write access the edit and delete actions are hidden. */
  canWrite: boolean;
  onMutation?: () => void;
}

function exportTransactionsAsCsv(transactions: TransactionRow[], depotName: string): void {
  const headers = ["date", "ticker", "type", "quantity", "price", "fees", "currency", "notes"];

  const escapeField = (value: string): string => `"${value.replace(/"/g, '""')}"`;

  const rows = transactions.map((t) =>
    [
      t.date.split("T")[0],
      t.ticker ?? "",
      t.type,
      t.quantity ?? "",
      t.price,
      t.fees,
      t.currency,
      t.notes ?? "",
    ]
      .map(escapeField)
      .join(","),
  );

  const csv = [headers.map(escapeField).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().split("T")[0];
  const safeName = depotName.replace(/[^a-zA-Z0-9-_]/g, "-").toLowerCase();
  const filename = `${safeName}-transactions-${today}.csv`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TYPE_BADGE_CONFIG: Record<
  string,
  { label: string; className: string; variant: "secondary" | "outline" }
> = {
  BUY: { label: "BUY", className: "text-green-500", variant: "secondary" },
  SELL: { label: "SELL", className: "text-red-500", variant: "outline" },
  CASH_IN: { label: "CASH IN", className: "text-blue-500", variant: "secondary" },
  CASH_OUT: { label: "CASH OUT", className: "text-orange-500", variant: "secondary" },
  DIVIDEND: { label: "DIVIDEND", className: "text-purple-500", variant: "secondary" },
};

function TypeBadge({ type }: { type: string }) {
  const cfg = TYPE_BADGE_CONFIG[type] ?? {
    label: type,
    className: "",
    variant: "secondary" as const,
  };
  return (
    <Badge variant={cfg.variant} className={cfg.className}>
      {cfg.label}
    </Badge>
  );
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "\u2026";
}

export function TransactionHistory({
  transactions,
  depotId,
  depotName,
  sellOptions,
  canWrite,
  onMutation,
}: TransactionHistoryProps) {
  const router = useRouter();
  const [editTarget, setEditTarget] = useState<TransactionRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.transactions.remove(depotId, deleteTarget);
      setDeleteTarget(null);
      if (onMutation) onMutation();
      else router.refresh();
    } catch (err) {
      // The dialog stays open, so the user can try again
      toastError(err, "Failed to delete transaction");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      {/* Export button — always visible */}
      <div className="flex items-center justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => exportTransactionsAsCsv(transactions, depotName)}
        >
          <DownloadIcon className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {transactions.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Ticker</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Fees</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(row.date), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell className="font-medium">{row.ticker ?? "\u2014"}</TableCell>
                  <TableCell>
                    <TypeBadge type={row.type} />
                  </TableCell>
                  <TableCell className="tabular-nums">{row.quantity ?? "\u2014"}</TableCell>
                  <TableCell className="tabular-nums">{row.price}</TableCell>
                  <TableCell className="tabular-nums">{row.fees}</TableCell>
                  <TableCell>{row.currency}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.notes ? truncate(row.notes, 50) : "\u2014"}
                  </TableCell>
                  <TableCell>
                    {canWrite && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditTarget(row)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onSelect={() => setDeleteTarget(row.id)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Edit dialog */}
          {editTarget && (
            <AddTransactionDialog
              depotId={depotId}
              sellOptions={sellOptions}
              mode="edit"
              initialValues={{
                id: editTarget.id,
                type: editTarget.type as "BUY" | "SELL" | "CASH_IN" | "CASH_OUT" | "DIVIDEND",
                ticker: editTarget.ticker ?? "",
                date: editTarget.date.split("T")[0],
                quantity: editTarget.quantity ?? "",
                price: editTarget.price,
                fees: editTarget.fees,
                currency: editTarget.currency,
                notes: editTarget.notes ?? "",
                amount: editTarget.price,
              }}
              open={!!editTarget}
              onOpenChange={(open) => {
                if (!open) setEditTarget(null);
              }}
              onEdited={() => (onMutation ? onMutation() : router.refresh())}
            />
          )}

          {/* Delete confirmation dialog */}
          <AlertDialog
            open={!!deleteTarget}
            onOpenChange={(v) => {
              if (!v) setDeleteTarget(null);
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This transaction will be permanently deleted. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                  {isDeleting ? "Deleting..." : "Delete"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </>
  );
}
