"use client";

import { MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-message";
import { Tag } from "@/components/tag";
import type { HeldStock } from "@/components/ticker-search-input";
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
import { api } from "@/lib/api-client";
import { formatQuantity, formatDate } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { useBusyGuard } from "@/lib/use-busy-guard";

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
  sellOptions: HeldStock[];
  /** Without write access the edit and delete actions are hidden. */
  canWrite: boolean;
  onMutation?: () => void;
}

const NUM = "text-right tabular-nums";
/** A field that does not apply to this type; "N/A" is for values that should exist. */
const NOT_APPLICABLE = "\u2014";

function TypeBadge({ type }: { type: string }) {
  return <Tag>{type.replace("_", " ")}</Tag>;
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
  // The target outlives the dialog, so the content does not vanish during the close animation
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteGuard = useBusyGuard(setDeleteOpen);
  async function deleteTransaction(id: string) {
    await api.transactions.remove(depotId, id);
    setDeleteOpen(false);
    if (onMutation) onMutation();
    else router.refresh();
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
                    <Money value={row.price} currency={row.currency} precise />
                  </TableCell>
                  <TableCell className={NUM}>
                    <Money value={row.fees} currency={row.currency} precise />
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
                            onSelect={() => {
                              setDeleteTarget(row.id);
                              setDeleteOpen(true);
                            }}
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
              transactionId={editTarget.id}
              initialValues={{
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
          <AlertDialog open={deleteOpen} onOpenChange={deleteGuard.onOpenChange}>
            <AlertDialogContent>
              {/* Inside the content, so closing the dialog clears a failure */}
              {deleteTarget && (
                <ConfirmDelete
                  onDelete={() => deleteTransaction(deleteTarget)}
                  setBusy={deleteGuard.setBusy}
                />
              )}
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </>
  );
}

function ConfirmDelete({
  onDelete,
  setBusy,
}: {
  onDelete: () => Promise<void>;
  setBusy: (busy: boolean) => void;
}) {
  // A normal Button, not AlertDialogAction: Radix would close before the delete ends
  const remove = useAction(async () => {
    try {
      await onDelete();
    } finally {
      setBusy(false);
    }
  }, "Failed to delete transaction");
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
        <AlertDialogDescription>
          This transaction will be permanently deleted. This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FormError message={remove.error} />
      <AlertDialogFooter>
        <AlertDialogCancel disabled={remove.pending}>Cancel</AlertDialogCancel>
        <Button
          variant="destructive"
          onClick={() => {
            setBusy(true); // before the action: updates inside it show only at its end
            remove.run();
          }}
          disabled={remove.pending}
        >
          {remove.pending ? "Deleting..." : "Delete"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
