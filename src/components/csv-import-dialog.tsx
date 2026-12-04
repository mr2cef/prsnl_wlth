"use client";

import { UploadIcon, AlertCircleIcon, CheckCircle2Icon, XCircleIcon } from "lucide-react";
import Papa from "papaparse";
import { useState, useRef } from "react";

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

// Row as parsed from CSV (all string values from papaparse)
interface CsvRow {
  date: string;
  ticker: string;
  type: string;
  quantity: string;
  price: string;
  fees: string;
  currency: string;
  notes: string;
}

// Preview row with validation state
interface PreviewRow {
  index: number;
  raw: CsvRow;
  errors: string[];
  isDuplicate: boolean;
  willImport: boolean;
}

// Existing transaction row shape from GET /api/depots/{id}/transactions
interface ExistingTransaction {
  date: string;
  type: string;
  ticker: string | null;
  price: string;
  quantity: string | null;
}

const VALID_TYPES = ["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"];

function validateRow(row: CsvRow): string[] {
  const errors: string[] = [];

  if (!row.date.match(/^\d{4}-\d{2}-\d{2}$/)) {
    errors.push("Invalid date (expected YYYY-MM-DD)");
  }

  const type = row.type?.toUpperCase();
  if (!VALID_TYPES.includes(type)) {
    errors.push(`Invalid type: "${row.type}" (must be one of: ${VALID_TYPES.join(", ")})`);
  }

  if (!row.currency || row.currency.length !== 3) {
    errors.push("Currency must be exactly 3 letters");
  }

  if (!row.price || isNaN(parseFloat(row.price)) || parseFloat(row.price) <= 0) {
    errors.push("Price/amount is required and must be a positive number");
  }

  if (type === "BUY" || type === "SELL") {
    if (!row.ticker?.trim()) errors.push("Ticker required for BUY/SELL");
    if (!row.quantity?.trim() || isNaN(parseFloat(row.quantity)) || parseFloat(row.quantity) <= 0) {
      errors.push("Quantity required for BUY/SELL (must be positive)");
    }
  }

  if (type === "DIVIDEND") {
    if (!row.ticker?.trim()) errors.push("Ticker required for DIVIDEND");
  }

  return errors;
}

function checkDuplicate(csvRow: CsvRow, existing: ExistingTransaction[]): boolean {
  const csvDate = csvRow.date;
  const csvType = csvRow.type.toUpperCase();
  const csvTicker = csvRow.ticker?.trim().toUpperCase() || null;
  const csvPrice = parseFloat(csvRow.price) || 0;
  const csvQty = csvRow.quantity?.trim() ? parseFloat(csvRow.quantity) : null;

  return existing.some((t) => {
    const tDate = t.date.split("T")[0];
    const tPrice = parseFloat(t.price) || 0;
    const tQty = t.quantity ? parseFloat(t.quantity) : null;
    const tTicker = t.ticker?.toUpperCase() ?? null;

    const priceMatch = Math.abs(tPrice - csvPrice) < 0.0001;
    const qtyMatch =
      (tQty === null && csvQty === null) ||
      (tQty !== null && csvQty !== null && Math.abs(tQty - csvQty) < 0.000001);

    return (
      tDate === csvDate && t.type === csvType && tTicker === csvTicker && priceMatch && qtyMatch
    );
  });
}

interface CsvImportDialogProps {
  depotId: string;
  onImported?: () => void;
}

export function CsvImportDialog({ depotId, onImported }: CsvImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "done">("upload");
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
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
    let existing: ExistingTransaction[] = [];
    try {
      const res = await fetch(`/api/depots/${depotId}/transactions`);
      if (res.ok) {
        existing = await res.json();
      }
    } catch {
      // Non-fatal — proceed without duplicate detection
    }

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => h.toLowerCase().trim(),
      complete: (result: Papa.ParseResult<Record<string, string>>) => {
        if (result.data.length === 0) {
          setImportError("CSV file is empty or has no data rows.");
          return;
        }

        const rows: PreviewRow[] = result.data.map((rawObj, i) => {
          const row: CsvRow = {
            date: rawObj["date"] ?? "",
            ticker: rawObj["ticker"] ?? "",
            type: rawObj["type"] ?? "",
            quantity: rawObj["quantity"] ?? "",
            price: rawObj["price"] ?? "",
            fees: rawObj["fees"] ?? "0",
            currency: rawObj["currency"] ?? "",
            notes: rawObj["notes"] ?? "",
          };
          const errors = validateRow(row);
          const dup = errors.length === 0 && checkDuplicate(row, existing);
          return {
            index: i,
            raw: row,
            errors,
            isDuplicate: dup,
            willImport: errors.length === 0 && !dup,
          };
        });

        setPreviewRows(rows);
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

    const toImport = previewRows
      .filter((r) => r.willImport)
      .map((r) => {
        const type = r.raw.type.toUpperCase();
        const base: Record<string, unknown> = {
          type,
          date: r.raw.date,
          currency: r.raw.currency.toUpperCase(),
          fees: r.raw.fees ? parseFloat(r.raw.fees) : 0,
          notes: r.raw.notes || undefined,
        };
        if (type === "BUY" || type === "SELL") {
          base.ticker = r.raw.ticker.toUpperCase();
          base.quantity = parseFloat(r.raw.quantity);
          base.price = parseFloat(r.raw.price);
        } else if (type === "DIVIDEND") {
          base.ticker = r.raw.ticker.toUpperCase();
          base.price = parseFloat(r.raw.price);
        } else {
          // CASH_IN, CASH_OUT
          base.price = parseFloat(r.raw.price);
        }
        return base;
      });

    if (toImport.length === 0) {
      setImportError("No valid rows to import (all rows are invalid or duplicates).");
      setStep("preview");
      return;
    }

    try {
      const response = await fetch(`/api/depots/${depotId}/transactions/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: toImport }),
      });

      if (!response.ok) {
        let message = "Import failed";
        try {
          const json = await response.json();
          message = json.error ?? json.message ?? message;
        } catch {
          /* ignore */
        }
        setImportError(message);
        setStep("preview");
        return;
      }

      const result = await response.json();
      setImportedCount(result.created as number);
      setStep("done");
      onImported?.();
    } catch {
      setImportError("Network error during import. Please try again.");
      setStep("preview");
    }
  }

  const validCount = previewRows.filter((r) => r.willImport).length;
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
            {importError && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {importError}
              </div>
            )}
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

            {importError && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {importError}
              </div>
            )}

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
                  {previewRows.map((row) => (
                    <TableRow
                      key={row.index}
                      className={
                        row.errors.length > 0
                          ? "bg-destructive/5"
                          : row.isDuplicate
                            ? "bg-yellow-500/5"
                            : ""
                      }
                    >
                      <TableCell className="text-xs text-muted-foreground">
                        {row.index + 1}
                      </TableCell>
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
