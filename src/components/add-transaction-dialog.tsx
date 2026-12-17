"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { TransactionForm, type TransactionFormProps } from "@/components/transaction-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface AddTransactionDialogProps extends TransactionFormProps {
  /** Controlled from outside; without `open`, the dialog has its own trigger button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddTransactionDialog({
  open,
  onOpenChange,
  onEdited,
  ...formProps
}: AddTransactionDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setIsOpen = onOpenChange ?? setInternalOpen;
  const isEdit = formProps.transactionId != null;
  // While saving, the dialog stays open: closing would lose a failure and allow a second save
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={(next) => (next || !busy) && setIsOpen(next)}>
      {open === undefined && (
        <DialogTrigger asChild>
          <Button size="sm">
            <PlusIcon className="h-4 w-4" />
            Add transaction
          </Button>
        </DialogTrigger>
      )}
      <DialogContent showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit transaction" : "Add transaction"}</DialogTitle>
        </DialogHeader>
        {/* Inside the content, so closing the dialog resets the form */}
        <TransactionForm
          {...formProps}
          onBusyChange={setBusy}
          onEdited={() => {
            setIsOpen(false);
            onEdited?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
