import { AlertCircleIcon, CheckCircle2Icon, XCircleIcon } from "lucide-react";

import { Tag } from "@/components/tag";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CsvPreviewRow } from "@/lib/csv-import";

/** Parsed CSV rows with their status, and how many will import. */
export function CsvPreview({
  rows: previewRows,
  validCount,
}: {
  rows: CsvPreviewRow[];
  validCount: number;
}) {
  const invalidCount = previewRows.filter((r) => r.errors.length > 0).length;
  const duplicateCount = previewRows.filter((r) => r.isDuplicate).length;

  return (
    <>
      {/* Summary counters */}
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="flex items-center gap-1 text-foreground">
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
          <span className="flex items-center gap-1 text-warn">
            <AlertCircleIcon className="h-4 w-4" />
            {duplicateCount} duplicate (skipped)
          </span>
        )}
      </div>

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
                  row.errors.length > 0 ? "bg-destructive/5" : row.isDuplicate ? "bg-warn/5" : ""
                }
              >
                <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                <TableCell>
                  {row.errors.length > 0 ? (
                    <div>
                      <Tag tone="error">Invalid</Tag>
                      <p className="mt-0.5 text-xs text-destructive">{row.errors.join("; ")}</p>
                    </div>
                  ) : row.isDuplicate ? (
                    <Tag tone="warn">Duplicate</Tag>
                  ) : (
                    <Tag>OK</Tag>
                  )}
                </TableCell>
                <TableCell className="text-xs">{row.raw.date}</TableCell>
                <TableCell className="text-xs">{row.raw.ticker || "—"}</TableCell>
                <TableCell className="text-xs">{row.raw.type}</TableCell>
                <TableCell className="text-xs tabular-nums">{row.raw.quantity || "—"}</TableCell>
                <TableCell className="text-xs tabular-nums">{row.raw.price}</TableCell>
                <TableCell className="text-xs tabular-nums">{row.raw.fees}</TableCell>
                <TableCell className="text-xs">{row.raw.currency}</TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {row.raw.notes || "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
