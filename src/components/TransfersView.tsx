import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Send } from 'lucide-react';
import { formatCents, parseDollarInputToCents } from '../lib/format';
import {
  executeDeposit,
  executeExternalPayout,
  executeInternalTransfer,
} from '../services/bankingService';
import {
  BankAccount,
  Beneficiary,
  TRANSACTION_CATEGORIES,
  TransactionCategory,
} from '../types/banking';

interface TransfersViewProps {
  uid: string;
  accounts: BankAccount[];
  beneficiaries: Beneficiary[];
  initialMode?: 'internal' | 'wire' | 'deposit';
  initialAccountId?: string;
  initialRecipientName?: string;
}

export const TransfersView: React.FC<TransfersViewProps> = ({
  uid,
  accounts,
  beneficiaries,
  initialMode = 'internal',
  initialAccountId,
  initialRecipientName,
}) => {
  const activeAccounts = accounts.filter((a) => a.status === 'active');

  const [mode, setMode] = useState<'internal' | 'wire' | 'deposit'>(initialMode);
  const [fromId, setFromId] = useState<string>(
    initialAccountId || activeAccounts[0]?.id || ''
  );
  const [toId, setToId] = useState<string>(activeAccounts[1]?.id || '');
  const [recipientName, setRecipientName] = useState<string>(initialRecipientName || '');
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string>('');
  const [depositSource, setDepositSource] = useState<string>('Stripe Treasury Payout');
  const [category, setCategory] = useState<TransactionCategory>('Vendor Payout');
  const [amountInput, setAmountInput] = useState<string>('500.00');
  const [memo, setMemo] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialRecipientName) {
      setMode('wire');
      setRecipientName(initialRecipientName);
    }
  }, [initialRecipientName]);

  useEffect(() => {
    if (initialAccountId) {
      setFromId(initialAccountId);
    } else if (!fromId && activeAccounts[0]) {
      setFromId(activeAccounts[0].id);
    }
    if (!toId && activeAccounts[1]) {
      setToId(activeAccounts[1].id);
    }
  }, [initialAccountId, activeAccounts, fromId, toId]);

  const handleSelectBeneficiary = (benId: string) => {
    setSelectedBeneficiaryId(benId);
    const found = beneficiaries.find((b) => b.id === benId);
    if (found) {
      setRecipientName(`${found.name} (•••• ${found.accountLast4})`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const amountCents = parseDollarInputToCents(amountInput);
      if (amountCents <= 0) {
        throw new Error('Enter a valid amount greater than $0.00.');
      }

      if (mode === 'internal') {
        await executeInternalTransfer(uid, {
          fromAccountId: fromId,
          toAccountId: toId,
          amountCents,
          memo,
        });
        setSuccessMsg(`Transferred ${formatCents(amountCents)} between accounts.`);
      } else if (mode === 'wire') {
        await executeExternalPayout(uid, {
          fromAccountId: fromId,
          recipientName,
          category,
          amountCents,
          memo,
        });
        setSuccessMsg(`Disbursed ${formatCents(amountCents)} to ${recipientName}.`);
      } else {
        await executeDeposit(uid, {
          accountId: fromId,
          amountCents,
          sourceName: depositSource,
          category: category === 'Vendor Payout' ? 'Payroll' : category,
          memo,
        });
        setSuccessMsg(`Deposited ${formatCents(amountCents)} into account.`);
      }

      setMemo('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedFromAccount = activeAccounts.find((a) => a.id === fromId);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Move Money &amp; Settlement
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Execute atomic internal book transfers, external ACH/wire disbursements, or deposit credits.
        </p>
      </div>

      {/* Segmented Control */}
      <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
        <button
          type="button"
          onClick={() => {
            setMode('internal');
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mode === 'internal'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Internal Transfer
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('wire');
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mode === 'wire'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          External Wire / ACH
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('deposit');
            setError(null);
            setSuccessMsg(null);
          }}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            mode === 'deposit'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Deposit Funds
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8">
        {activeAccounts.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            You need at least one active deposit account before moving money.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {mode === 'deposit' ? 'Destination Account' : 'From Account'}
                </label>
                <select
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCents(a.balanceCents)})
                    </option>
                  ))}
                </select>
                {selectedFromAccount && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
                    Available: {formatCents(selectedFromAccount.balanceCents)}
                  </p>
                )}
              </div>

              {mode === 'internal' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    To Account
                  </label>
                  <select
                    value={toId}
                    onChange={(e) => setToId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatCents(a.balanceCents)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {mode === 'wire' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Saved Beneficiary (Optional)
                  </label>
                  <select
                    value={selectedBeneficiaryId}
                    onChange={(e) => handleSelectBeneficiary(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Custom recipient...</option>
                    {beneficiaries.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} · {b.bankName} (•••• {b.accountLast4})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {mode === 'deposit' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Funding Source
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={depositSource}
                    onChange={(e) => setDepositSource(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {mode === 'wire' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Legal business or person name"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Ledger Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {TRANSACTION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Amount (USD)
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  max="10000000"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Reference Memo
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="Optional invoice or settlement note"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'internal'
                  ? 'Instant zero-fee internal settlement'
                  : mode === 'wire'
                  ? 'Same-day ACH & wire clearing'
                  : 'Immediate ledger credit'}
              </span>
              <button
                type="submit"
                disabled={submitting || (mode === 'internal' && activeAccounts.length < 2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Settling...'
                    : mode === 'internal'
                    ? 'Execute Transfer'
                    : mode === 'wire'
                    ? 'Send Payment'
                    : 'Post Deposit'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
