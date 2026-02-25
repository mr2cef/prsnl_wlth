'use client';

import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface TransactionRow {
  id: string;
  ticker: string | null;    // null for CASH_IN/CASH_OUT
  type: string;             // 'BUY' | 'SELL' | 'CASH_IN' | 'CASH_OUT' | 'DIVIDEND'
  date: string;             // ISO string from DB
  quantity: string | null;  // null for CASH_IN/CASH_OUT/DIVIDEND
  price: string;            // always present: price/share or cash amount
  fees: string;
  currency: string;
  notes: string | null;
}

interface TransactionHistoryProps {
  transactions: TransactionRow[];
}

const TYPE_BADGE_CONFIG: Record<string, { label: string; className: string; variant: 'secondary' | 'outline' }> = {
  BUY:      { label: 'BUY',      className: 'text-green-500',  variant: 'secondary' },
  SELL:     { label: 'SELL',     className: 'text-red-500',    variant: 'outline'   },
  CASH_IN:  { label: 'CASH IN',  className: 'text-blue-500',   variant: 'secondary' },
  CASH_OUT: { label: 'CASH OUT', className: 'text-orange-500', variant: 'secondary' },
  DIVIDEND: { label: 'DIVIDEND', className: 'text-purple-500', variant: 'secondary' },
};

function TypeBadge({ type }: { type: string }) {
  const cfg = TYPE_BADGE_CONFIG[type] ?? { label: type, className: '', variant: 'secondary' as const };
  return <Badge variant={cfg.variant} className={cfg.className}>{cfg.label}</Badge>;
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '…';
}

export function TransactionHistory({ transactions }: TransactionHistoryProps) {
  if (transactions.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground text-sm">No transactions yet.</p>
      </div>
    );
  }

  return (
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
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="text-muted-foreground">
              {format(new Date(row.date), 'dd MMM yyyy')}
            </TableCell>
            <TableCell className="font-medium">{row.ticker ?? '—'}</TableCell>
            <TableCell>
              <TypeBadge type={row.type} />
            </TableCell>
            <TableCell>{row.quantity ?? '—'}</TableCell>
            <TableCell>{row.price}</TableCell>
            <TableCell>{row.fees}</TableCell>
            <TableCell>{row.currency}</TableCell>
            <TableCell className="text-muted-foreground">
              {row.notes ? truncate(row.notes, 50) : '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
