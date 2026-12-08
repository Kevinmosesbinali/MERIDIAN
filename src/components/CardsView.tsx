import React, { useState } from 'react';
import {
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Plus,
  ShoppingBag,
  Unlock,
  X,
} from 'lucide-react';
import { formatCents, parseDollarInputToCents } from '../lib/format';
import {
  executeCardPurchase,
  issueBankCard,
  updateCardControls,
} from '../services/bankingService';
import {
  BankAccount,
  BankCard,
  CardBrand,
  CardFormat,
  TRANSACTION_CATEGORIES,
  TransactionCategory,
} from '../types/banking';

interface CardsViewProps {
  uid: string;
  defaultHolderName: string;
  accounts: BankAccount[];
  cards: BankCard[];
}

export const CardsView: React.FC<CardsViewProps> = ({
  uid,
  defaultHolderName,
  accounts,
  cards,
}) => {
  const activeAccounts = accounts.filter((a) => a.status === 'active');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [chargeCard, setChargeCard] = useState<BankCard | null>(null);
  const [limitCard, setLimitCard] = useState<BankCard | null>(null);

  // Issue card state
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id || '');
  const [label, setLabel] = useState('');
  const [holderName, setHolderName] = useState(defaultHolderName);
  const [cardFormat, setCardFormat] = useState<CardFormat>('virtual');
  const [brand, setBrand] = useState<CardBrand>('Visa');
  const [limitInput, setLimitInput] = useState('5000.00');

  // Charge simulation state
  const [merchantName, setMerchantName] = useState('Cloudflare Enterprise');
  const [chargeCategory, setChargeCategory] = useState<TransactionCategory>('Software & Cloud');
  const [chargeAmount, setChargeAmount] = useState('185.00');
  const [chargeMemo, setChargeMemo] = useState('Monthly infrastructure billing');

  // Limit edit state
  const [newLimitInput, setNewLimitInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accountLookup: Record<string, BankAccount> = {};
  for (const a of accounts) accountLookup[a.id] = a;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const limitCents = parseDollarInputToCents(limitInput);
      await issueBankCard(uid, {
        accountId: accountId || activeAccounts[0]?.id,
        label,
        cardholderName: holderName,
        cardFormat,
        brand,
        monthlyLimitCents: limitCents,
      });
      setLabel('');
      setShowIssueModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue card.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chargeCard) return;
    setSubmitting(true);
    setError(null);
    try {
      const amountCents = parseDollarInputToCents(chargeAmount);
      await executeCardPurchase(uid, {
        cardId: chargeCard.id,
        merchantName,
        category: chargeCategory,
        amountCents,
        memo: chargeMemo,
      });
      setChargeCard(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Card authorization declined.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitCard) return;
    setSubmitting(true);
    setError(null);
    try {
      const cents = parseDollarInputToCents(newLimitInput);
      await updateCardControls(limitCard.id, { monthlyLimitCents: cents });
      setLimitCard(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update spend limit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Debit &amp; Virtual Cards
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Issue cards linked to checking liquidity, enforce monthly spend limits, and manage merchant controls.
          </p>
        </div>

        <button
          type="button"
          disabled={activeAccounts.length === 0}
          onClick={() => {
            setAccountId(activeAccounts[0]?.id || '');
            setError(null);
            setShowIssueModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Issue Card
        </button>
      </div>

      {cards.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <CreditCard className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            No cards issued yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Issue a virtual or physical debit card linked to an active checking account.
          </p>
          <button
            type="button"
            disabled={activeAccounts.length === 0}
            onClick={() => setShowIssueModal(true)}
            className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg disabled:opacity-50"
          >
            Issue First Card
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {cards.map((card) => {
            const revealed = !!revealedIds[card.id];
            const linkedAcct = accountLookup[card.accountId];
            const utilizationPct = Math.min(
              100,
              Math.round((card.spentThisMonthCents / card.monthlyLimitCents) * 100)
            );
            const isDarkSurface = card.cardFormat === 'physical';

            return (
              <div
                key={card.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
              >
                {/* Physical / Virtual Card Visual */}
                <div
                  className={`rounded-xl p-6 flex flex-col justify-between min-h-[190px] border ${
                    isDarkSurface
                      ? 'bg-slate-900 text-slate-100 border-slate-800'
                      : 'bg-slate-800 text-slate-100 border-slate-700'
                  } ${card.status !== 'active' ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-400">
                        {card.cardFormat === 'physical' ? 'Physical Titanium' : 'Virtual Card'} ·{' '}
                        {card.label}
                      </p>
                      <p className="text-xs font-medium text-emerald-400 mt-0.5">
                        {card.status.charAt(0).toUpperCase() + card.status.slice(1)}
                      </p>
                    </div>
                    <span className="font-display font-bold text-sm tracking-wide text-slate-200">
                      {card.brand}
                    </span>
                  </div>

                  <div className="my-4 flex items-center justify-between gap-4">
                    <p className="font-mono tabular-nums text-lg sm:text-xl tracking-widest text-white">
                      {revealed
                        ? `4893  2018  6410  ${card.last4}`
                        : `••••  ••••  ••••  ${card.last4}`}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleReveal(card.id)}
                      className="p-1.5 text-slate-300 hover:text-white rounded-md"
                      aria-label={revealed ? 'Hide card number' : 'Reveal card number'}
                    >
                      {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="flex items-end justify-between text-xs text-slate-300">
                    <div>
                      <p className="text-[11px] text-slate-400">Cardholder</p>
                      <p className="font-medium text-white mt-0.5">{card.cardholderName}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-[11px] text-slate-400">Expires</p>
                      <p className="text-white mt-0.5">
                        {String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Spend Cap & Linked Account */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-600 dark:text-slate-400">
                      Monthly Spend · Linked to {linkedAcct?.name || 'Checking'}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatCents(card.spentThisMonthCents)} / {formatCents(card.monthlyLimitCents)}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        utilizationPct >= 90
                          ? 'bg-red-600'
                          : utilizationPct >= 70
                          ? 'bg-amber-600'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${utilizationPct}%` }}
                    />
                  </div>
                </div>

                {/* Card Controls */}
                {card.status !== 'cancelled' && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={card.onlinePayments}
                          onChange={(e) =>
                            updateCardControls(card.id, { onlinePayments: e.target.checked })
                          }
                          className="rounded border-slate-300 dark:border-slate-700"
                        />
                        Online
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={card.internationalPayments}
                          onChange={(e) =>
                            updateCardControls(card.id, {
                              internationalPayments: e.target.checked,
                            })
                          }
                          className="rounded border-slate-300 dark:border-slate-700"
                        />
                        International
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLimitCard(card);
                          setNewLimitInput((card.monthlyLimitCents / 100).toFixed(2));
                          setError(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Edit Limit
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateCardControls(card.id, {
                            status: card.status === 'active' ? 'frozen' : 'active',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {card.status === 'active' ? (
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

                      <button
                        type="button"
                        disabled={card.status !== 'active'}
                        onClick={() => {
                          setChargeCard(card);
                          setError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-md hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Post Purchase
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Issue Card Modal */}
      {showIssueModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Issue New Debit Card
              </h3>
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleIssueCard} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Funding Account
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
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
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Card Label
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={48}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Travel & Lodging"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Format
                  </label>
                  <select
                    value={cardFormat}
                    onChange={(e) => setCardFormat(e.target.value as CardFormat)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="virtual">Virtual</option>
                    <option value="physical">Physical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Network
                  </label>
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value as CardBrand)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Monthly Spend Limit (USD)
                </label>
                <input
                  type="number"
                  required
                  min="100"
                  max="1000000"
                  step="0.01"
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowIssueModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  {submitting ? 'Issuing...' : 'Issue Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post Card Purchase Modal */}
      {chargeCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Authorize Card Purchase · •••• {chargeCard.last4}
              </h3>
              <button
                type="button"
                onClick={() => setChargeCard(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSimulateCharge} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Merchant Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount (USD)
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={chargeCategory}
                    onChange={(e) => setChargeCategory(e.target.value as TransactionCategory)}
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

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Receipt Memo
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={chargeMemo}
                  onChange={(e) => setChargeMemo(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setChargeCard(null)}
                  className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  {submitting ? 'Authorizing...' : 'Authorize Charge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Limit Modal */}
      {limitCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Monthly Spend Cap · •••• {limitCard.last4}
            </h3>
            <form onSubmit={handleSaveLimit} className="space-y-4">
              <input
                type="number"
                required
                min="100"
                max="1000000"
                step="0.01"
                value={newLimitInput}
                onChange={(e) => setNewLimitInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLimitCard(null)}
                  className="px-3 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg"
                >
                  Save Limit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
