import React, { useState } from 'react';
import {
  Check,
  Copy,
  Landmark,
  Lock,
  Plus,
  Unlock,
  X,
} from 'lucide-react';
import {
  formatApy,
  formatCents,
  formatTimestamp,
  parseDollarInputToCents,
} from '../lib/format';
import {
  createBankAccount,
  updateAccountStatusOrName,
} from '../services/bankingService';
import { AccountType, BankAccount } from '../types/banking';

interface AccountsViewProps {
  uid: string;
  accounts: BankAccount[];
  onQuickDeposit: (accountId: string) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  uid,
  accounts,
  onQuickDeposit,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<AccountType>('checking');
  const [openingDeposit, setOpeningDeposit] = useState('1000.00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [editName, setEditName] = useState('');

  const handleCopyDetails = (acct: BankAccount) => {
    const text = `Account: ${acct.name}\nRouting: ${acct.routingNumber}\nAccount Number: ${acct.accountNumber}`;
    navigator.clipboard.writeText(text);
    setCopiedId(acct.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const cents = openingDeposit.trim() ? parseDollarInputToCents(openingDeposit) : 0;
      await createBankAccount(uid, {
        name: newName,
        type: newType,
        openingDepositCents: cents,
      });
      setNewName('');
      setOpeningDeposit('1000.00');
      setShowCreateModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFreeze = async (acct: BankAccount) => {
    if (acct.status === 'closed') return;
    const nextStatus = acct.status === 'active' ? 'frozen' : 'active';
    await updateAccountStatusOrName(acct.id, { status: nextStatus });
  };

  const handleCloseAccount = async (acct: BankAccount) => {
    if (acct.balanceCents !== 0) return;
    await updateAccountStatusOrName(acct.id, { status: 'closed' });
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setSubmitting(true);
    try {
      await updateAccountStatusOrName(editingAccount.id, { name: editName });
      setEditingAccount(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Deposit &amp; Reserve Accounts
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Open checking, high-yield savings, or dedicated treasury vaults with instant ACH routing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Open Account
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <Landmark className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            No bank accounts open
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Create your first Meridian account to generate a routing number and begin managing funds.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors"
          >
            Open First Account
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {accounts.map((acct) => (
            <div
              key={acct.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {acct.name}
                      </h3>
                      <span
                        className={`text-xs font-medium ${
                          acct.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : acct.status === 'frozen'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        · {acct.status.charAt(0).toUpperCase() + acct.status.slice(1)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {acct.type === 'checking'
                        ? 'Commercial Checking'
                        : acct.type === 'savings'
                        ? 'High-Yield Savings'
                        : 'Treasury Vault'}{' '}
                      · {formatApy(acct.apyBps)} · Opened {formatTimestamp(acct.createdAt)}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
                      {formatCents(acct.balanceCents)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Available USD</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 py-4 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400 mb-1">Account Number</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {acct.accountNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400 mb-1">ABA Routing</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {acct.routingNumber}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickDeposit(acct.id)}
                    disabled={acct.status !== 'active'}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    Deposit Funds
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyDetails(acct)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {copiedId === acct.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Routing
                      </>
                    )}
                  </button>
                </div>

                {acct.status !== 'closed' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAccount(acct);
                        setEditName(acct.name);
                      }}
                      className="px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFreeze(acct)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                    >
                      {acct.status === 'active' ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          Freeze
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          Unfreeze
                        </>
                      )}
                    </button>
                    {acct.balanceCents === 0 && (
                      <button
                        type="button"
                        onClick={() => handleCloseAccount(acct)}
                        className="px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors"
                      >
                        Close
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Open New Account Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Open New Bank Account
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Payroll Disbursement"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Type
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as AccountType)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-emerald-500"
                >
                  <option value="checking">Operating Checking (0.45% APY)</option>
                  <option value="savings">High-Yield Savings (4.35% APY)</option>
                  <option value="vault">Treasury Reserve Vault (4.85% APY)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Initial Funding Deposit (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10000000"
                  value={openingDeposit}
                  onChange={(e) => setOpeningDeposit(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Opening...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Account Modal */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Rename Account
            </h3>
            <form onSubmit={handleRenameSubmit} className="space-y-4">
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-3 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
