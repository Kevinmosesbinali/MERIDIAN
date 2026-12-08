import { Timestamp } from 'firebase/firestore';
import { BankTransaction } from '../types/banking';

export function formatCents(cents: number, showSign = false): string {
  const absDollars = Math.abs(cents) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absDollars);

  if (cents < 0) return `-${formatted}`;
  if (showSign && cents > 0) return `+${formatted}`;
  return formatted;
}

export function formatCompactCents(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(dollars);
}

export function parseDollarInputToCents(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 100);
}

export function formatApy(apyBps: number): string {
  return `${(apyBps / 100).toFixed(2)}% APY`;
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/[^0-9]/g, '');
  const last4 = digits.slice(-4);
  return `•••• ${last4}`;
}

export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatTimestampWithTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Pending settlement';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${random}`;
}

export function generateAccountNumber(): string {
  const p1 = Math.floor(1000 + Math.random() * 9000);
  const p2 = Math.floor(1000 + Math.random() * 9000);
  const p3 = Math.floor(1000 + Math.random() * 9000);
  return `${p1}-${p2}-${p3}`;
}

export function generateCustomerCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `MRD-${num}`;
}

export function advanceDateByCadence(isoDate: string, cadence: 'weekly' | 'monthly' | 'quarterly'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (cadence === 'weekly') {
    date.setUTCDate(date.getUTCDate() + 7);
  } else if (cadence === 'monthly') {
    date.setUTCMonth(date.getUTCMonth() + 1);
  } else {
    date.setUTCMonth(date.getUTCMonth() + 3);
  }
  return date.toISOString().slice(0, 10);
}

export function exportTransactionsCsv(
  transactions: BankTransaction[],
  accountLookup: Record<string, string>
): void {
  const headers = [
    'Date',
    'Account',
    'Counterparty',
    'Category',
    'Type',
    'Direction',
    'Amount (USD)',
    'Balance After (USD)',
    'Status',
    'Memo',
  ];

  const escapeCsv = (value: string) => {
    const safe = value.replace(/"/g, '""');
    return `"${safe}"`;
  };

  const rows = transactions.map((tx) => {
    const dateStr = tx.createdAt ? tx.createdAt.toDate().toISOString() : '';
    const acctName = accountLookup[tx.accountId] || tx.accountId;
    const signedAmount = tx.direction === 'credit' ? (tx.amountCents / 100).toFixed(2) : (-tx.amountCents / 100).toFixed(2);
    const balAfter = (tx.balanceAfterCents / 100).toFixed(2);
    return [
      escapeCsv(dateStr),
      escapeCsv(acctName),
      escapeCsv(tx.counterpartyName),
      escapeCsv(tx.category),
      escapeCsv(tx.type),
      escapeCsv(tx.direction),
      signedAmount,
      balAfter,
      escapeCsv(tx.status),
      escapeCsv(tx.memo),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `meridian-statement-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
