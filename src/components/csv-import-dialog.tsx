"use client";

import { UploadIcon } from "lucide-react";
import Papa from "papaparse";
import { useState } from "react";
import { toast } from "sonner";

import { CsvPreview } from "@/components/csv-preview";
import { FormError, FormSuccess } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api-client";
import { importablePayloads, previewCsvRows, type CsvPreviewRow } from "@/lib/csv-import";
import { useBusyGuard } from "@/lib/use-busy-guard";

interface CsvImportDialogProps {
  depotId: string;
  onImported?: () => void;
}

export function CsvImportDialog({ depotId, onImported }: CsvImportDialogProps) {
  const [open, setOpen] = useState(false);
  const guard = useBusyGuard(setOpen);
  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UploadIcon className="h-4 w-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[85vh] max-w-4xl overflow-y-auto"
        showCloseButton={!guard.busy}
      >
        <DialogHeader>
          <DialogTitle>Import Transactions from CSV</DialogTitle>
        </DialogHeader>
        {/* Inside the content, so closing the dialog resets the import */}
        <CsvImport
          depotId={depotId}
          onImported={onImported}
          onClose={() => setOpen(false)}
          onBusyChange={guard.setBusy}
        />
      </DialogContent>
    </Dialog>
  );
}

function CsvImport({
  depotId,
  onImported,
  onClose,
  onBusyChange,
}: CsvImportDialogProps & { onClose: () => void; onBusyChange: (busy: boolean) => void }) {
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "done">("upload");
  const [previewRows, setPreviewRows] = useState<CsvPreviewRow[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);

  function chooseAnotherFile() {
    setStep("upload");
    setPreviewRows([]);
    setImportError(null);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset so same file can be re-selected after fixing
    e.target.value = "";
    setImportError(null);

    // Fetch existing transactions for duplicate detection
    // Without them the import still works, just without duplicate detection
    const existing = await api.transactions.list(depotId).catch(() => {
      toast.warning("Could not load existing transactions; duplicates will not be detected.");
      return [];
    });

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => h.toLowerCase().trim(),
      complete: (result) => {
        if (result.data.length === 0) {
          setImportError("CSV file is empty or has no data rows.");
          return;
        }
        setPreviewRows(previewCsvRows(result.data, existing));
        setStep("preview");
      },
      error: (err: { message: string }) => {
        setImportError(`Failed to parse CSV: ${err.message}`);
      },
    });
  }

  const toImport = importablePayloads(previewRows);
  const validCount = toImport.length; // the import button is disabled without any

  async function handleConfirmImport() {
    setImportError(null);
    setStep("importing");
    onBusyChange(true);
    try {
      const { created } = await api.transactions.createMany(depotId, toImport);
      setImportedCount(created);
      setStep("done");
    } catch (err) {
      setImportError(errorMessage(err, "Import failed"));
      setStep("preview");
      return;
    } finally {
      onBusyChange(false);
    }
    // After the try: a failing callback must not report a stored import as failed
    onImported?.();
  }

  return (
    <>
      {/* Step: Upload */}
      {step === "upload" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Upload a CSV file with columns:{" "}
            <code className="rounded bg-muted px-1 text-xs">
              date, ticker, type, quantity, price, fees, currency, notes
            </code>
          </p>
          <p className="text-xs text-muted-foreground">
            Date format: YYYY-MM-DD. Type must be one of: BUY, SELL, CASH_IN, CASH_OUT, DIVIDEND.
            Use the Export CSV button to download a template.
          </p>
          <FormError message={importError} />
          <div>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelect}
              className="hidden"
              id="csv-file-input"
            />
            <label htmlFor="csv-file-input" className="cursor-pointer">
              <Button variant="outline" asChild>
                <span>
                  <UploadIcon className="h-4 w-4" />
                  Choose CSV file
                </span>
              </Button>
            </label>
          </div>
        </div>
      )}

      {/* Step: Preview */}
      {step === "preview" && (
        <div className="space-y-4">
          <CsvPreview rows={previewRows} validCount={validCount} />
          <FormError message={importError} />

          {/* Actions */}
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={chooseAnotherFile}>
              Choose different file
            </Button>
            <Button onClick={handleConfirmImport} disabled={validCount === 0}>
              Import {validCount} Transaction{validCount !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}

      {/* Step: Importing */}
      {step === "importing" && (
        <div className="py-8 text-center">
          <p className="text-sm text-muted-foreground">Importing transactions...</p>
        </div>
      )}

      {/* Step: Done */}
      {step === "done" && (
        <div className="space-y-4">
          <FormSuccess
            message={`Imported ${importedCount} transaction${importedCount !== 1 ? "s" : ""}.`}
          />
          <div className="flex justify-end">
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
      )}
    </>
  );
}
