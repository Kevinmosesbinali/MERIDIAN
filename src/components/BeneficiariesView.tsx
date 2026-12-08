import React, { useState } from 'react';
import {
  CalendarClock,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { formatCents, parseDollarInputToCents } from '../lib/format';
import {
  addBeneficiary,
  createScheduledPayment,
  deleteBeneficiary,
  deleteScheduledPayment,
  executeScheduledPaymentNow,
  toggleScheduledPaymentStatus,
} from '../services/bankingService';
import {
  BankAccount,
  Beneficiary,
  PaymentCadence,
  ScheduledPayment,
  TRANSACTION_CATEGORIES,
  TransactionCategory,
} from '../types/banking';

interface BeneficiariesViewProps {
  uid: string;
  accounts: BankAccount[];
  beneficiaries: Beneficiary[];
  scheduledPayments: ScheduledPayment[];
  onRefresh: () => Promise<void>;
  onSendWireToBeneficiary: (recipientLabel: string) => void;
}

export const BeneficiariesView: React.FC<BeneficiariesViewProps> = ({
  uid,
  accounts,
  beneficiaries,
  scheduledPayments,
  onRefresh,
  onSendWireToBeneficiary,
}) => {
  const activeAccounts = accounts.filter((a) => a.status === 'active');

  const [showAddBen, setShowAddBen] = useState(false);
  const [benName, setBenName] = useState('');
  const [benBank, setBenBank] = useState('');
  const [benRouting, setBenRouting] = useState('');
  const [benLast4, setBenLast4] = useState('');
  const [benType, setBenType] = useState<'checking' | 'savings'>('checking');
  const [benNickname, setBenNickname] = useState('');

  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [schAccountId, setSchAccountId] = useState(activeAccounts[0]?.id || '');
  const [schRecipient, setSchRecipient] = useState('');
  const [schCategory, setSchCategory] = useState<TransactionCategory>('Utilities');
  const [schAmount, setSchAmount] = useState('250.00');
  const [schCadence, setSchCadence] = useState<PaymentCadence>('monthly');
  const [schNextDate, setSchNextDate] = useState('2027-01-01');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accountLookup: Record<string, string> = {};
  for (const a of accounts) accountLookup[a.id] = a.name;

  const handleAddBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await addBeneficiary(uid, {
        name: benName,
        bankName: benBank,
        routingNumber: benRouting,
        accountLast4: benLast4,
        accountType: benType,
        nickname: benNickname,
      });
      await onRefresh();
      setBenName('');
      setBenBank('');
      setBenRouting('');
      setBenLast4('');
      setBenNickname('');
      setShowAddBen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save beneficiary.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBen = async (id: string) => {
    await deleteBeneficiary(id);
    await onRefresh();
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const amountCents = parseDollarInputToCents(schAmount);
      await createScheduledPayment(uid, {
        accountId: schAccountId || activeAccounts[0]?.id,
        recipientName: schRecipient,
        category: schCategory,
        amountCents,
        cadence: schCadence,
        nextRunDate: schNextDate,
      });
      await onRefresh();
      setSchRecipient('');
      setShowAddSchedule(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create scheduled payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecuteNow = async (payment: ScheduledPayment) => {
    setError(null);
    try {
      await executeScheduledPaymentNow(uid, payment);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment execution failed.');
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Beneficiaries Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Saved Beneficiaries
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Verified external ACH and wire recipients for fast payouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAddBen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Add Beneficiary
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {beneficiaries.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
                No beneficiaries saved
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add external vendors, landlords, or payroll counterparties to streamline wire disbursements.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Institution</th>
                    <th className="py-3 px-4">Routing &amp; Account</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {beneficiaries.map((ben) => (
                    <tr key={ben.id}>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {ben.name}
                        </p>
                        {ben.nickname && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {ben.nickname}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {ben.bankName} · {ben.accountType}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        ABA {ben.routingNumber} · •••• {ben.accountLast4}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onSendWireToBeneficiary(`${ben.name} (•••• ${ben.accountLast4})`)
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-emerald-500"
                          >
                            <Send className="w-3 h-3" />
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBen(ben.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            aria-label="Remove beneficiary"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Scheduled & Recurring Payments */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Recurring &amp; Scheduled Payments
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Manage recurring bills and trigger manual settlement runs on demand.
            </p>
          </div>
          <button
            type="button"
            disabled={activeAccounts.length === 0}
            onClick={() => {
              setSchAccountId(activeAccounts[0]?.id || '');
              setError(null);
              setShowAddSchedule(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Schedule Autopay
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {scheduledPayments.length === 0 ? (
            <div className="p-10 text-center">
              <CalendarClock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
                No recurring payments scheduled
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Set up automated weekly, monthly, or quarterly vendor and utility disbursements.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Payee</th>
                    <th className="py-3 px-4">Funding Account</th>
                    <th className="py-3 px-4">Cadence &amp; Next Run</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {scheduledPayments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {pay.recipientName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {pay.category} ·{' '}
                          <span
                            className={
                              pay.status === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {pay.status}
                          </span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {accountLookup[pay.accountId] || 'Account'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                        {pay.cadence} · {pay.nextRunDate}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {formatCents(pay.amountCents)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleExecuteNow(pay)}
                            disabled={pay.status !== 'active'}
                            className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-md hover:bg-slate-800 disabled:opacity-40"
                          >
                            Pay Now
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await toggleScheduledPaymentStatus(
                                pay.id,
                                pay.status === 'active' ? 'paused' : 'active'
                              );
                              await onRefresh();
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            aria-label={pay.status === 'active' ? 'Pause' : 'Resume'}
                          >
                            {pay.status === 'active' ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteScheduledPayment(pay.id);
                              await onRefresh();
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            aria-label="Delete schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Add Beneficiary Modal */}
      {showAddBen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Add External Beneficiary
              </h3>
              <button
                type="button"
                onClick={() => setShowAddBen(false)}
                className="p-1.5 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddBeneficiary} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Legal Recipient Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={benName}
                  onChange={(e) => setBenName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Receiving Bank Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={benBank}
                  onChange={(e) => setBenBank(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    9-Digit Routing
                  </label>
                  <input
                    type="text"
                    required
                    pattern="[0-9]{9}"
                    maxLength={9}
                    value={benRouting}
                    onChange={(e) => setBenRouting(e.target.value)}
                    placeholder="021000021"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Account Last 4
                  </label>
                  <input
                    type="text"
                    required
                    pattern="[0-9]{4}"
                    maxLength={4}
                    value={benLast4}
                    onChange={(e) => setBenLast4(e.target.value)}
                    placeholder="4829"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Account Type
                  </label>
                  <select
                    value={benType}
                    onChange={(e) => setBenType(e.target.value as 'checking' | 'savings')}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="checking">Checking</option>
                    <option value="savings">Savings</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nickname
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={benNickname}
                    onChange={(e) => setBenNickname(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddBen(false)}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  {submitting ? 'Saving...' : 'Save Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Autopay Modal */}
      {showAddSchedule && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Schedule Recurring Payment
              </h3>
              <button
                type="button"
                onClick={() => setShowAddSchedule(false)}
                className="p-1.5 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSchedule} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Funding Account
                </label>
                <select
                  value={schAccountId}
                  onChange={(e) => setSchAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCents(a.balanceCents)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Payee Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={schRecipient}
                  onChange={(e) => setSchRecipient(e.target.value)}
                  placeholder="e.g. Pacific Electric & Gas"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Amount (USD)
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={schAmount}
                    onChange={(e) => setSchAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={schCategory}
                    onChange={(e) => setSchCategory(e.target.value as TransactionCategory)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {TRANSACTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cadence
                  </label>
                  <select
                    value={schCadence}
                    onChange={(e) => setSchCadence(e.target.value as PaymentCadence)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Next Run Date
                  </label>
                  <input
                    type="date"
                    required
                    value={schNextDate}
                    onChange={(e) => setSchNextDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddSchedule(false)}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  {submitting ? 'Scheduling...' : 'Create Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
