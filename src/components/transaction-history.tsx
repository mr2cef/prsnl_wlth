"use client";

import { MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { EmptyState } from "@/components/empty-state";
import { Tag, type TagTone } from "@/components/tag";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { Money } from "@/components/value";
import { api, toastError } from "@/lib/api-client";
import { formatQuantity, formatDate } from "@/lib/format";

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
  sellOptions: Array<{ symbol: string; quantity: string }>;
  /** Without write access the edit and delete actions are hidden. */
  canWrite: boolean;
  onMutation?: () => void;
}

export function exportTransactionsAsCsv(transactions: TransactionRow[], depotName: string): void {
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

const NUM = "text-right tabular-nums";
/** A field that does not apply to this type; "N/A" is for values that should exist. */
const NOT_APPLICABLE = "\u2014";

/** Color only where the type moves money into or out of a position. */
const TYPE_TONE: Record<string, TagTone> = { BUY: "gain", SELL: "loss", DIVIDEND: "brand" };

function TypeBadge({ type }: { type: string }) {
  return <Tag tone={TYPE_TONE[type]}>{type.replace("_", " ")}</Tag>;
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "\u2026";
}

export function TransactionHistory({
  transactions,
  depotId,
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
      {transactions.length === 0 ? (
        <EmptyState title="No transactions yet" />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Ticker</TableHead>
                <TableHead className={NUM}>Qty</TableHead>
                <TableHead className={NUM}>Price / amount</TableHead>
                <TableHead className={NUM}>Fees</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {formatDate(row.date)}
                  </TableCell>
                  <TableCell>
                    <TypeBadge type={row.type} />
                  </TableCell>
                  <TableCell className="font-mono text-[13px]">
                    {row.ticker ?? NOT_APPLICABLE}
                  </TableCell>
                  <TableCell className={NUM}>
                    {row.quantity ? formatQuantity(row.quantity) : NOT_APPLICABLE}
                  </TableCell>
                  <TableCell className={NUM}>
                    <Money value={row.price} currency={row.currency} />
                  </TableCell>
                  <TableCell className={NUM}>
                    <Money value={row.fees} currency={row.currency} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.notes ? truncate(row.notes, 50) : NOT_APPLICABLE}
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
