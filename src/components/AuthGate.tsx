import React, { useState } from 'react';
import { signInWithPopup, User } from 'firebase/auth';
import { ArrowRight, Building2, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { provisionEmptyProfile, provisionStarterBanking } from '../services/bankingService';

interface SignInScreenProps {
  onSignedIn?: () => void;
}

export const SignInScreen: React.FC<SignInScreenProps> = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
      <header className="flex items-center justify-between gap-8 px-6 md:px-12 py-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display">
          Meridian Bank
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">Checking &amp; Treasury</span>
          <span className="whitespace-nowrap shrink-0">Wire Settlement</span>
          <span className="whitespace-nowrap shrink-0">Corporate Cards</span>
          <span className="whitespace-nowrap shrink-0">Audit Ledger</span>
        </nav>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {loading ? 'Connecting...' : 'Sign In'}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tracking-wide">
              Private &amp; Commercial Banking Infrastructure
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight text-balance">
              Institutional treasury, checking, and card controls in one ledger.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Manage operating liquidity, earn 4.35% APY on reserve accounts, execute atomic internal transfers and external wires, and issue virtual or physical debit cards with real-time spend caps.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
                  4.35% APY
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Treasury Reserve Yield
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
                  $250,000
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  FDIC Sweep Protection
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-slate-100">
                  Instant
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Atomic Book Transfers
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Client Vault Access
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verified identity authentication
                  </p>
                </div>
              </div>

              {error && (
                <div className="mb-5 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                <span>{loading ? 'Authenticating...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Owner-isolated Firestore ledger and card controls</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Atomic double-entry settlement with integer-cent math</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="px-6 md:px-12 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span>Meridian Bank, N.A. · Member FDIC</span>
        <span>Routing 021000021 · USD Institutional Clearing</span>
      </footer>
    </div>
  );
};

interface OnboardingGateProps {
  user: User;
  onComplete: () => Promise<void>;
}

export const OnboardingGate: React.FC<OnboardingGateProps> = ({ user, onComplete }) => {
  const [submitting, setSubmitting] = useState<'starter' | 'empty' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleStarter = async () => {
    setSubmitting('starter');
    setError(null);
    try {
      await provisionStarterBanking(user);
      await onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not provision accounts.');
      setSubmitting(null);
    }
  };

  const handleEmpty = async () => {
    setSubmitting('empty');
    setError(null);
    try {
      await provisionEmptyProfile(user);
      await onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initialize profile.');
      setSubmitting(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 md:p-10">
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
          Account Activation
        </p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
          Welcome, {user.displayName || user.email}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
          Choose how to initialize your Meridian Bank workspace. You can open a pre-funded starter suite with checking, high-yield reserve, and debit cards, or begin with an empty vault.
        </p>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Standard Banking Suite
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Operating Checking ($24,850.00) · Treasury Reserve ($68,400.00) · 2 Debit Cards · 1 Beneficiary
              </p>
            </div>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={handleStarter}
              className="w-full px-4 py-2.5 bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50"
            >
              {submitting === 'starter' ? 'Opening Accounts...' : 'Open Starter Accounts'}
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                Clean Slate Vault
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Activate your client profile with zero initial accounts and configure every ledger manually.
              </p>
            </div>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={handleEmpty}
              className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
            >
              {submitting === 'empty' ? 'Initializing...' : 'Start with Empty Vault'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
