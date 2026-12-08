import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Landmark,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import {
  formatApy,
  formatCents,
  formatCompactCents,
  formatTimestamp,
  maskAccountNumber,
} from '../lib/format';
import { BankAccount, BankCard, BankTransaction, ScheduledPayment } from '../types/banking';

interface OverviewViewProps {
  accounts: BankAccount[];
  transactions: BankTransaction[];
  cards: BankCard[];
  scheduledPayments: ScheduledPayment[];
  onNavigate: (tab: 'accounts' | 'transfers' | 'transactions' | 'cards' | 'beneficiaries') => void;
  onQuickDeposit: (accountId?: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  accounts,
  transactions,
  cards,
  scheduledPayments,
  onNavigate,
  onQuickDeposit,
}) => {
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.status !== 'closed'),
    [accounts]
  );

  const totalLiquidityCents = useMemo(
    () => activeAccounts.reduce((sum, a) => sum + a.balanceCents, 0),
    [activeAccounts]
  );

  const checkingLiquidityCents = useMemo(
    () =>
      activeAccounts
        .filter((a) => a.type === 'checking')
        .reduce((sum, a) => sum + a.balanceCents, 0),
    [activeAccounts]
  );

  const reserveLiquidityCents = useMemo(
    () =>
      activeAccounts
        .filter((a) => a.type === 'savings' || a.type === 'vault')
        .reduce((sum, a) => sum + a.balanceCents, 0),
    [activeAccounts]
  );

  const projectedAnnualYieldCents = useMemo(
    () =>
      activeAccounts.reduce(
        (sum, a) => sum + Math.round((a.balanceCents * a.apyBps) / 10000),
        0
      ),
    [activeAccounts]
  );

  const { totalCreditsCents, totalDebitsCents, categoryTotals } = useMemo(() => {
    let credits = 0;
    let debits = 0;
    const catMap: Record<string, number> = {};

    for (const tx of transactions) {
      if (tx.direction === 'credit') {
        credits += tx.amountCents;
      } else {
        debits += tx.amountCents;
        catMap[tx.category] = (catMap[tx.category] || 0) + tx.amountCents;
      }
    }

    const sortedCats = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      totalCreditsCents: credits,
      totalDebitsCents: debits,
      categoryTotals: sortedCats,
    };
  }, [transactions]);

  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);
  const accountLookup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of accounts) map[a.id] = a.name;
    return map;
  }, [accounts]);

  const activeCardsCount = cards.filter((c) => c.status === 'active').length;
  const activeSchedulesCount = scheduledPayments.filter((p) => p.status === 'active').length;
  const maxBarCents = Math.max(totalCreditsCents, totalDebitsCents, 100);

  return (
    <div className="space-y-8">
      {/* Primary Balance Anchor + 4-Column KPI Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Total Consolidated Balance · {activeAccounts.length} Active Accounts
            </p>
            <h2 className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {formatCents(totalLiquidityCents)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onQuickDeposit(activeAccounts[0]?.id)}
              disabled={activeAccounts.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Deposit Funds
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transfers')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Move Money
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Operating Checking
            </p>
            <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
              {formatCents(checkingLiquidityCents)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Immediate clearing liquidity
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Savings &amp; Reserve Vaults
            </p>
            <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
              {formatCents(reserveLiquidityCents)}
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 font-mono tabular-nums">
              +{formatCents(projectedAnnualYieldCents)}/yr projected yield
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Recorded Inflows
            </p>
            <p className="font-mono tabular-nums text-xl font-semibold text-emerald-700 dark:text-emerald-400">
              {formatCents(totalCreditsCents, true)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Across {transactions.filter((t) => t.direction === 'credit').length} credit entries
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Recorded Outflows
            </p>
            <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
              -{formatCents(totalDebitsCents)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {activeCardsCount} active cards · {activeSchedulesCount} autopays
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Accounts & Cashflow Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Deposit Accounts List */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Deposit Accounts
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Routing 021000021 · USD Clearing
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('accounts')}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Manage Accounts
              </button>
            </div>

            {activeAccounts.length === 0 ? (
              <div className="py-10 text-center border-t border-slate-200 dark:border-slate-800">
                <Landmark className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
                  No open accounts yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Open a checking, high-yield savings, or reserve vault to start transacting.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('accounts')}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors"
                >
                  Open First Account
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {activeAccounts.map((acct) => (
                  <div
                    key={acct.id}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {acct.name}
                        </span>
                        {acct.status === 'frozen' && (
                          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                            · Frozen
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {acct.type.charAt(0).toUpperCase() + acct.type.slice(1)} ·{' '}
                        {maskAccountNumber(acct.accountNumber)} · {formatApy(acct.apyBps)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                        {formatCents(acct.balanceCents)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onQuickDeposit(acct.id)}
                        disabled={acct.status !== 'active'}
                        className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline mt-0.5 disabled:opacity-40"
                      >
                        Add funds
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              All balances verified via atomic ledger settlement
            </span>
            <button
              type="button"
              onClick={() => onNavigate('cards')}
              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {cards.length} Cards
            </button>
          </div>
        </section>

        {/* Cashflow & Outflow Allocation */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cashflow Summary
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
              Settled inflows versus disbursements
            </p>

            {/* Clean SVG Horizontal Comparative Bars */}
            <div className="space-y-4 mb-6">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Inflows</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatCents(totalCreditsCents)}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.round((totalCreditsCents / maxBarCents) * 100))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Outflows</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatCents(totalDebitsCents)}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-slate-800 dark:bg-slate-300 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.round((totalDebitsCents / maxBarCents) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                Top Outflow Categories
              </p>
              {categoryTotals.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No settled debit activity recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {categoryTotals.map(([cat, cents]) => {
                    const pct = totalDebitsCents > 0 ? Math.round((cents / totalDebitsCents) * 100) : 0;
                    return (
                      <div key={cat} className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-slate-300 truncate pr-3">
                          {cat}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                          {formatCompactCents(cents)} · {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Net Cashflow</span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                totalCreditsCents - totalDebitsCents >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCents(totalCreditsCents - totalDebitsCents, true)}
            </span>
          </div>
        </section>
      </div>

      {/* Recent Ledger Activity */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Ledger Activity
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest settled credits, internal transfers, and card authorizations
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            View Full Ledger
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-200 dark:border-slate-800">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
              No transactions posted yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Deposit funds or initiate a transfer to populate your ledger.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Counterparty</th>
                  <th className="py-3 pr-4">Account</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {recentTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                      {formatTimestamp(tx.createdAt)}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        {tx.direction === 'credit' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px]">
                          {tx.counterpartyName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {accountLookup[tx.accountId] || 'Account'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td
                      className={`py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        tx.direction === 'credit'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.direction === 'credit'
                        ? formatCents(tx.amountCents, true)
                        : `-${formatCents(tx.amountCents)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
