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
  ticker: string;
  type: string;           // 'BUY' | 'SELL'
  date: string;           // ISO string from DB
  quantity: string;
  price: string;
  fees: string;
  currency: string;
  notes: string | null;
}

interface TransactionHistoryProps {
  transactions: TransactionRow[];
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
            <TableCell className="font-medium">{row.ticker}</TableCell>
            <TableCell>
              {row.type === 'BUY' ? (
                <Badge variant="secondary" className="text-green-500">
                  BUY
                </Badge>
              ) : (
                <Badge variant="outline" className="text-red-500">
                  SELL
                </Badge>
              )}
            </TableCell>
            <TableCell>{row.quantity}</TableCell>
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
