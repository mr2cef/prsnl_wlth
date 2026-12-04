"use client";

import { UploadIcon, AlertCircleIcon, CheckCircle2Icon, XCircleIcon } from "lucide-react";
import Papa from "papaparse";
import { useState, useRef } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/form-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api-client";
import { importablePayloads, previewCsvRows, type CsvPreviewRow } from "@/lib/csv-import";

interface CsvImportDialogProps {
  depotId: string;
  onImported?: () => void;
}

export function CsvImportDialog({ depotId, onImported }: CsvImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "done">("upload");
  const [previewRows, setPreviewRows] = useState<CsvPreviewRow[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setStep("upload");
    setPreviewRows([]);
    setImportedCount(0);
    setImportError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleOpenChange(v: boolean) {
    setOpen(v);
    if (!v) reset();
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

  async function handleConfirmImport() {
    setImportError(null);
    setStep("importing");

    const toImport = importablePayloads(previewRows);

    if (toImport.length === 0) {
      setImportError("No valid rows to import (all rows are invalid or duplicates).");
      setStep("preview");
      return;
    }

    try {
      const { created } = await api.transactions.createMany(depotId, toImport);
      setImportedCount(created);
      setStep("done");
      onImported?.();
    } catch (err) {
      setImportError(errorMessage(err, "Import failed"));
      setStep("preview");
    }
  }

  const validCount = importablePayloads(previewRows).length;
  const invalidCount = previewRows.filter((r) => r.errors.length > 0).length;
  const duplicateCount = previewRows.filter((r) => r.isDuplicate).length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UploadIcon className="mr-2 h-4 w-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Transactions from CSV</DialogTitle>
        </DialogHeader>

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
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileSelect}
                className="hidden"
                id="csv-file-input"
              />
              <label htmlFor="csv-file-input" className="cursor-pointer">
                <Button variant="outline" asChild>
                  <span>
                    <UploadIcon className="mr-2 h-4 w-4" />
                    Choose CSV File
                  </span>
                </Button>
              </label>
            </div>
          </div>
        )}

        {/* Step: Preview */}
        {step === "preview" && (
          <div className="space-y-4">
            {/* Summary counters */}
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="flex items-center gap-1 text-green-600">
                <CheckCircle2Icon className="h-4 w-4" />
                {validCount} will import
              </span>
              {invalidCount > 0 && (
                <span className="flex items-center gap-1 text-destructive">
                  <XCircleIcon className="h-4 w-4" />
                  {invalidCount} invalid (skipped)
                </span>
              )}
              {duplicateCount > 0 && (
                <span className="flex items-center gap-1 text-yellow-600">
                  <AlertCircleIcon className="h-4 w-4" />
                  {duplicateCount} duplicate (skipped)
                </span>
              )}
            </div>

            <FormError message={importError} />

            {/* Preview table */}
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">#</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Ticker</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Fees</TableHead>
                    <TableHead>Curr</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((row, i) => (
                    <TableRow
                      key={i}
                      className={
                        row.errors.length > 0
                          ? "bg-destructive/5"
                          : row.isDuplicate
                            ? "bg-yellow-500/5"
                            : ""
                      }
                    >
                      <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                      <TableCell>
                        {row.errors.length > 0 ? (
                          <div>
                            <Badge variant="destructive" className="text-xs">
                              Invalid
                            </Badge>
                            <p className="mt-0.5 text-xs text-destructive">
                              {row.errors.join("; ")}
                            </p>
                          </div>
                        ) : row.isDuplicate ? (
                          <Badge
                            variant="outline"
                            className="border-yellow-600 text-xs text-yellow-600"
                          >
                            Duplicate
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-green-600 text-xs text-green-600"
                          >
                            OK
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{row.raw.date}</TableCell>
                      <TableCell className="text-xs">{row.raw.ticker || "—"}</TableCell>
                      <TableCell className="text-xs">{row.raw.type}</TableCell>
                      <TableCell className="text-xs">{row.raw.quantity || "—"}</TableCell>
                      <TableCell className="text-xs">{row.raw.price}</TableCell>
                      <TableCell className="text-xs">{row.raw.fees}</TableCell>
                      <TableCell className="text-xs">{row.raw.currency}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.raw.notes || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={reset}>
                Choose Different File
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
            <div className="flex items-center gap-2 rounded-md bg-green-500/10 px-3 py-3 text-sm text-green-600">
              <CheckCircle2Icon className="h-5 w-5 flex-shrink-0" />
              Successfully imported {importedCount} transaction{importedCount !== 1 ? "s" : ""}.
            </div>
            <div className="flex justify-end">
              <Button onClick={() => handleOpenChange(false)}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
