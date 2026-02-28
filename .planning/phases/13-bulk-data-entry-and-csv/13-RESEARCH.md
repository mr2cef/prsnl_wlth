# Phase 13: Bulk Data Entry and CSV - Research

**Researched:** 2026-02-28
**Domain:** CSV file I/O, multi-row form management, bulk API, Next.js Route Handlers
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Multi-row entry form
- A "bulk entry" mode separate from the existing single-transaction quick-add dialog
- Spreadsheet-style table: multiple rows rendered simultaneously, each row has the same fields as the single-add form (type, ticker, date, quantity, price, fees, currency)
- User fills N rows and submits all in one action — not sequential one-by-one
- The existing quick-add repeat mode (form stays open pre-filled) remains unchanged alongside bulk entry

#### CSV export
- Export button on the depot transaction history section — downloads a CSV file immediately (no server-side generation delay)
- Columns: date (YYYY-MM-DD), ticker, type, quantity, price, fees, currency, notes
- All transactions for the depot in the export — no filtering UI required
- Filename pattern: `{depot-name}-transactions-{YYYY-MM-DD}.csv`

#### CSV import
- Upload interface on the depot page (button near transaction history)
- After file selection: show a preview table with all rows before committing
- Per-row validation errors highlighted inline in the preview table (missing required fields, invalid values)
- Duplicate detection runs before any rows are written — duplicates flagged in the preview
- User reviews the preview and confirms; only valid, non-duplicate rows are imported in a single batch
- Import format matches export format (same column names) for round-trip compatibility

### Claude's Discretion
- Exact multi-row form UX (inline editable table vs. stacked row-forms vs. modal with row list)
- Duplicate detection criteria (exact field combination to use — e.g., ticker + date + type + quantity + price)
- Whether bulk entry and CSV import/export are in the same UI section or separate entry points
- Error handling for partial import failures (if any rows fail server-side after client validation passes)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| TXN-04 | Multi-row spreadsheet form allows batch entry of multiple transactions at once | `useFieldArray` (react-hook-form) manages dynamic row arrays; bulk POST endpoint accepts array body; `prisma.$transaction()` for atomic write |
| TXN-05 | User can export all transactions for a depot as CSV file | Client-side CSV generation with manual string building or papaparse; `URL.createObjectURL` + anchor click for immediate browser download |
| TXN-06 | User can import transactions from CSV with preview, per-row validation, and duplicate detection | papaparse for CSV parsing; existing zod schema reused per-row; duplicate check via `prisma.transaction.findMany` with composite key before write |
</phase_requirements>

## Summary

Phase 13 builds three related but distinct features on top of the existing transaction infrastructure: CSV export (pure client-side, no new API), multi-row bulk entry form (new API endpoint + new UI component), and CSV import with preview + validation (new API endpoint + multi-step UI flow).

The project uses Next.js 16.1.6, React 19, react-hook-form 7.71.2 with `useFieldArray` for dynamic row management, zod v4 for validation, Prisma 7.4.1 with SQLite, and shadcn/ui components. No new UI library is needed. The only external package that would be genuinely useful is **papaparse** for CSV parsing on import — CSV export can be done in ~10 lines of vanilla JS.

The key architectural insight: the existing `POST /api/depots/[id]/transactions` endpoint handles one row. A new `POST /api/depots/[id]/transactions/bulk` endpoint will accept an array, run `prisma.$transaction()` for atomicity, and optionally run duplicate detection before writing. This same bulk endpoint serves both the multi-row form and the CSV import confirm flow.

**Primary recommendation:** Use `useFieldArray` from react-hook-form for multi-row form; papaparse for CSV parsing; client-side `Blob` + `URL.createObjectURL` for CSV export; bulk Prisma transaction for atomic batch write; and a composite-key `findMany` for duplicate detection before commit.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-hook-form | ^7.71.2 (already installed) | Multi-row form state with `useFieldArray` | `useFieldArray` is the canonical API for dynamic row arrays; already used in `AddTransactionDialog` |
| zod | ^4.3.6 (already installed) | Per-row schema validation | Already used throughout; `z.array(CreateTransactionSchema)` wraps existing schema |
| papaparse | ^5.x | CSV parsing (import only) | Most widely-used browser CSV parser; handles edge cases (quoted commas, CRLF, BOM); lightweight (~45KB gzip) |
| shadcn/ui | already installed | Table, Dialog, Button, Badge, Input, Select | All required components already in use; no new library needed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @types/papaparse | ^5.x | TypeScript types for papaparse | When installing papaparse |
| date-fns | already installed (used in TransactionHistory) | Date formatting for export filename | Already available |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| papaparse | Native `FileReader` + manual split | Manual approach fails on quoted fields containing commas; papaparse handles all RFC 4180 edge cases |
| papaparse | `csv-parse` (Node.js) | csv-parse is server-side only; papaparse works in both browser and Node; prefer browser parsing for immediate preview |
| Client-side CSV export | Server-side route handler | Server route adds latency and complexity; all transaction data already on client via `transactionRows` prop |
| `useFieldArray` | `useState([])` with manual updates | `useFieldArray` integrates with react-hook-form validation, error tracking, and field dirty-state; manual array is footgun |

**Installation:**
```bash
npm install papaparse
npm install --save-dev @types/papaparse
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── app/api/depots/[id]/
│   ├── transactions/
│   │   ├── route.ts                 # existing — single POST/GET
│   │   └── bulk/
│   │       └── route.ts             # new — bulk POST (array body)
├── components/
│   ├── bulk-transaction-form.tsx    # new — multi-row form component
│   ├── csv-import-dialog.tsx        # new — file upload + preview + confirm dialog
│   └── transaction-history.tsx      # existing — add Export button here
```

### Pattern 1: useFieldArray for Multi-Row Form
**What:** `useFieldArray` from react-hook-form manages a dynamic array of row objects with proper TypeScript types and per-field validation.
**When to use:** Any time you need a variable-length list of structured form rows.
**Example:**
```typescript
// Source: react-hook-form docs — useFieldArray
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const rowSchema = z.object({
  type: z.enum(['BUY', 'SELL', 'CASH_IN', 'CASH_OUT', 'DIVIDEND']),
  ticker: z.string().max(20).optional(),
  date: z.string().min(1, 'Required'),
  quantity: z.string().optional(),
  price: z.string().min(1, 'Required'),
  fees: z.string().default('0'),
  currency: z.string().length(3),
  notes: z.string().optional(),
});

const bulkSchema = z.object({ rows: z.array(rowSchema).min(1) });
type BulkFormValues = z.infer<typeof bulkSchema>;

function BulkTransactionForm({ depotId }: { depotId: string }) {
  const form = useForm<BulkFormValues>({
    resolver: zodResolver(bulkSchema),
    defaultValues: { rows: [{ type: 'BUY', date: today(), fees: '0', currency: 'EUR' }] },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'rows' });
  // fields[i] has { id, ...rowValues } — id is stable key for React
}
```

### Pattern 2: Client-Side CSV Export
**What:** Build a CSV string from the transaction data already available in the component, then trigger a browser download with no server round-trip.
**When to use:** Export of data that's already loaded in the client component.
**Example:**
```typescript
// Source: MDN — Blob, URL.createObjectURL
function exportTransactionsAsCsv(transactions: TransactionRow[], depotName: string) {
  const headers = ['date', 'ticker', 'type', 'quantity', 'price', 'fees', 'currency', 'notes'];
  const rows = transactions.map(t => [
    t.date.split('T')[0],    // YYYY-MM-DD
    t.ticker ?? '',
    t.type,
    t.quantity ?? '',
    t.price,
    t.fees,
    t.currency,
    t.notes ?? '',
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${depotName}-transactions-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
```

### Pattern 3: papaparse CSV Import with Preview
**What:** Use papaparse's `parse()` with `header: true` to get an array of objects keyed by column name. Validate each row with zod, then display in a preview table before committing.
**When to use:** File upload → validate → preview → confirm flow.
**Example:**
```typescript
// Source: papaparse docs — Papa.parse
import Papa from 'papaparse';

function handleFileSelect(file: File) {
  Papa.parse(file, {
    header: true,           // Row 0 becomes object keys
    skipEmptyLines: true,
    complete: (result) => {
      // result.data = Array<Record<string, string>>
      const parsed = result.data.map((row, i) => {
        const validation = rowSchema.safeParse(normalizeRow(row));
        return {
          index: i,
          raw: row,
          data: validation.success ? validation.data : null,
          error: validation.success ? null : validation.error.flatten(),
        };
      });
      setPreviewRows(parsed);
    },
  });
}
```

### Pattern 4: Bulk API with Duplicate Detection
**What:** New `POST /api/depots/[id]/transactions/bulk` accepts array body. Validates all rows first, then checks for duplicates against existing transactions, then writes valid non-duplicate rows in a single `prisma.$transaction()`.
**When to use:** Any multi-row atomic write.
**Example:**
```typescript
// Duplicate detection key: depotId + date + type + ticker + price + quantity
// (per STATE.md: confirmed decision from v2.0 research)
const duplicateCheck = await prisma.transaction.findMany({
  where: {
    depotId: id,
    OR: rows.map(r => ({
      date: new Date(r.date + 'T00:00:00.000Z'),
      type: r.type,
      ticker: r.ticker ?? null,
      price: new Prisma.Decimal(r.price),
      quantity: r.quantity ? new Prisma.Decimal(r.quantity) : null,
    })),
  },
});

// Atomic bulk write
await prisma.$transaction(
  validRows.map(r => prisma.transaction.create({ data: { ...r, depotId: id } }))
);
```

### Anti-Patterns to Avoid
- **`Promise.all()` over single-row POST:** Hammers the endpoint N times; use bulk endpoint + `prisma.$transaction()` instead (per STATE.md decision)
- **Server-side CSV export route:** Adds unnecessary latency; data is already in client
- **Manual CSV parsing with `split(','):`** Breaks on quoted fields containing commas, CRLF line endings, BOM markers — use papaparse
- **Duplicate detection after write:** Per STATE.md and CONTEXT.md — check BEFORE any rows are written, flag in preview UI
- **Crossing the RSC boundary with Prisma Decimal objects:** Already established pattern — serialize via `.toString()` or `.toFixed()` before returning from RSC

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CSV parsing | Custom split-based parser | papaparse | Handles RFC 4180: quoted fields with commas, embedded newlines, CRLF, BOM, encoding |
| Dynamic form row array | `useState` with manual splicing | `useFieldArray` | Integration with form validation, error tracking, dirty state, and stable `id` keys for React reconciliation |
| CSV escaping | Manual quote logic | Standard double-quote escaping (already 3 lines) | Only minimal quoting needed for export; import uses papaparse |
| Atomic batch writes | `Promise.all()` single-row POSTs | `prisma.$transaction()` | Single transaction = all-or-nothing semantics; proper rollback on failure |

**Key insight:** The only genuinely novel library needed is papaparse for import. Everything else leverages what's already installed.

## Common Pitfalls

### Pitfall 1: useFieldArray and zodResolver type mismatch
**What goes wrong:** `useFieldArray` requires the field array name to be typed correctly in the zod schema. Mismatching the key name causes silent type errors.
**Why it happens:** TypeScript inference with `useFieldArray` is strict about the schema shape.
**How to avoid:** Define `z.object({ rows: z.array(rowSchema) })` — the outer object key must match the `name` passed to `useFieldArray({ name: 'rows' })`.
**Warning signs:** `fields` array is typed as `never` or TypeScript complains about `append()` argument types.

### Pitfall 2: papaparse header key case sensitivity
**What goes wrong:** CSV column headers from export are lowercase (`date`, `ticker`) but user edits file or uses different capitalisation — `Papa.parse(..., { header: true })` returns the exact header string as the key.
**Why it happens:** papaparse is case-sensitive on header keys.
**How to avoid:** Normalise keys with `transformHeader: h => h.toLowerCase().trim()` in parse options, then map the normalised keys to the schema fields.

### Pitfall 3: Decimal serialization in bulk endpoint
**What goes wrong:** Prisma Decimal objects from `prisma.transaction.findMany` (for duplicate detection) cannot be compared directly with `===` to incoming string values.
**Why it happens:** Prisma Decimal is a custom class; `new Prisma.Decimal('10.5') === new Prisma.Decimal('10.5')` is false.
**How to avoid:** Use `.equals()` for Decimal comparison, or compare `.toString()` representations. The `findMany` OR-clause approach (shown in Pattern 4) works correctly because Prisma handles the SQL equality internally.

### Pitfall 4: RSC boundary — serialization required
**What goes wrong:** The depot page is an RSC passing `transactionRows` to a client component. CSV export will be triggered from the client component, which already receives serialized rows. No additional serialization needed — but if the import API returns Decimal objects, they must be serialized before crossing the boundary.
**Why it happens:** Established project pattern (see existing RSC code in `depots/[id]/page.tsx`).
**How to avoid:** Bulk import route handler serializes all returned rows via existing `serializeRow()` utility.

### Pitfall 5: Ticker required for BUY/SELL/DIVIDEND in bulk form
**What goes wrong:** The multi-row form needs conditional field validation (same as single-add): ticker required for BUY/SELL/DIVIDEND, quantity required for BUY/SELL, amount used for CASH and DIVIDEND.
**Why it happens:** The existing `formSchema` in `add-transaction-dialog.tsx` uses `.superRefine()` for cross-field rules — the bulk row schema must replicate this.
**How to avoid:** Extract the `superRefine` logic into a shared validator and reuse it in both the bulk row schema and the import validation.

### Pitfall 6: File input re-trigger
**What goes wrong:** In React, `<input type="file">` does not re-fire `onChange` if the same file is selected twice (e.g., user re-imports after fixing errors).
**Why it happens:** Browser does not fire `change` event when value unchanged.
**How to avoid:** Reset the file input's value to `''` after processing: `e.target.value = ''`.

## Code Examples

### Extracting shared row schema for reuse
```typescript
// Source: existing formSchema in add-transaction-dialog.tsx — adapt for bulk
// Shared between BulkTransactionForm and CSV import validation
export const transactionRowSchema = z.object({
  type: z.enum(['BUY', 'SELL', 'CASH_IN', 'CASH_OUT', 'DIVIDEND']),
  ticker: z.string().max(20).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  quantity: z.string().optional(),
  price: z.string().min(1, 'Required'),
  fees: z.string().default('0'),
  currency: z.string().length(3),
  notes: z.string().max(500).optional(),
}).superRefine((data, ctx) => {
  if (data.type === 'BUY' || data.type === 'SELL') {
    if (!data.ticker) ctx.addIssue({ code: 'custom', path: ['ticker'], message: 'Required for BUY/SELL' });
    if (!data.quantity) ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Required for BUY/SELL' });
  }
  if (data.type === 'DIVIDEND') {
    if (!data.ticker) ctx.addIssue({ code: 'custom', path: ['ticker'], message: 'Required for DIVIDEND' });
  }
});
```

### Bulk endpoint skeleton
```typescript
// src/app/api/depots/[id]/transactions/bulk/route.ts
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';

const BulkCreateSchema = z.object({
  rows: z.array(CreateTransactionSchema).min(1).max(500),
});

export async function POST(request: NextRequest, { params }: RouteParams) {
  // 1. Auth + write-check (same as single-row POST)
  // 2. Parse + validate all rows
  // 3. Upsert Stock FK for ticker rows
  // 4. Duplicate detection with findMany OR-clause
  // 5. prisma.$transaction([...creates]) — atomic
  // 6. Return { created: N, skipped: M, duplicates: [...] }
}
```

### papaparse with header normalisation
```typescript
Papa.parse(file, {
  header: true,
  skipEmptyLines: true,
  transformHeader: (h: string) => h.toLowerCase().trim(),
  complete: (result: Papa.ParseResult<Record<string, string>>) => {
    // result.data has lowercase keys matching CSV column names
  },
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Server-side CSV generation (temp files) | Client-side Blob + createObjectURL | Browser standard ~2015, now universal | No API route needed for export |
| `window.location = csvDataURI` | `URL.createObjectURL(blob)` + revokeObjectURL | ~2018 | Data URIs limited to ~2MB; Blobs handle large files |
| Manual CSV row-by-row inserts | `prisma.$transaction([...creates])` | Prisma v2+ | Atomic batch write, single DB transaction |

**Deprecated/outdated:**
- `window.open('data:text/csv,...')`: Data URI approach; deprecated for large files — use Blob approach instead
- `Promise.all()` over single-row endpoints for bulk inserts: Explicit anti-pattern in project STATE.md

## Open Questions

1. **Ticker search in bulk form rows**
   - What we know: The single-add form uses `TickerSearchInput` (live search dropdown). In a table with many rows, having a full search dropdown per row adds complexity and potential z-index issues.
   - What's unclear: Whether bulk entry rows need live ticker search or a plain text input is acceptable (user types ticker directly).
   - Recommendation: Use plain `<Input>` for ticker in bulk form rows (user knows their tickers); reserve `TickerSearchInput` for single-add dialog. The import preview uses text display only. Claude's discretion applies here.

2. **Partial import error handling**
   - What we know: If all client-side validation passes but a server-side write fails mid-batch (e.g., FK constraint), `prisma.$transaction()` will roll back all rows.
   - What's unclear: Whether to surface this to the user as a retry or as an error.
   - Recommendation: Return HTTP 422 with error details; display error in the import dialog; do not close dialog (let user retry or cancel). This is Claude's discretion.

## Sources

### Primary (HIGH confidence)
- Codebase inspection: `src/app/api/depots/[id]/transactions/route.ts` — confirmed `CreateTransactionSchema`, auth pattern, Decimal serialization, `canWrite` check
- Codebase inspection: `src/components/add-transaction-dialog.tsx` — confirmed `formSchema` with `.superRefine()`, react-hook-form 7.x usage, field visibility logic
- Codebase inspection: `src/components/depot-page-client.tsx` + `src/app/(app)/depots/[id]/page.tsx` — confirmed component hierarchy, `canWrite` prop, `transactionRows` serialization pattern
- Codebase inspection: `prisma/schema.prisma` — confirmed Transaction model fields, Decimal types, indices
- `package.json` — confirmed versions: react-hook-form 7.71.2, zod 4.3.6, Next.js 16.1.6, React 19, Prisma 7.4.1; papaparse NOT installed

### Secondary (MEDIUM confidence)
- react-hook-form `useFieldArray` API — verified against project's existing react-hook-form 7.x usage pattern; `useFieldArray` has been stable since v7.0
- papaparse API (`header: true`, `transformHeader`, `skipEmptyLines`) — widely documented; APIs have been stable for years

### Tertiary (LOW confidence)
- None — all claims verified from codebase or stable library docs

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions confirmed from package.json + codebase
- Architecture: HIGH — patterns derived from existing codebase structure
- Pitfalls: HIGH — derived from direct code inspection of existing patterns

**Research date:** 2026-02-28
**Valid until:** 2026-03-30 (stable libraries)
