import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeftRight,
  CreditCard,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AccountsView } from './components/AccountsView';
import { OnboardingGate, SignInScreen } from './components/AuthGate';
import { BeneficiariesView } from './components/BeneficiariesView';
import { CardsView } from './components/CardsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { TransfersView } from './components/TransfersView';
import { auth, db, handleFirestoreError } from './lib/firebase';
import {
  fetchBeneficiaries,
  fetchScheduledPayments,
  getUserProfile,
} from './services/bankingService';
import {
  BankAccount,
  BankCard,
  BankTransaction,
  Beneficiary,
  OperationType,
  ScheduledPayment,
  UserProfile,
} from './types/banking';

type NavTab =
  | 'overview'
  | 'accounts'
  | 'transfers'
  | 'transactions'
  | 'cards'
  | 'beneficiaries';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', icon: Landmark },
  { id: 'transfers', label: 'Move Money', icon: ArrowLeftRight },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'cards', label: 'Cards', icon: CreditCard },
  { id: 'beneficiaries', label: 'Beneficiaries', icon: Users },
];

function BankingWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [cards, setCards] = useState<BankCard[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [scheduledPayments, setScheduledPayments] = useState<ScheduledPayment[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [transferMode, setTransferMode] = useState<'internal' | 'wire' | 'deposit'>('internal');
  const [transferAccountId, setTransferAccountId] = useState<string | undefined>(undefined);
  const [transferRecipient, setTransferRecipient] = useState<string | undefined>(undefined);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setAccounts([]);
        setTransactions([]);
        setCards([]);
        setBeneficiaries([]);
        setScheduledPayments([]);
      }
    });
    return unsubscribe;
  }, []);

  const loadProfileAndLists = useCallback(async (uid: string) => {
    setProfileLoading(true);
    try {
      const userProf = await getUserProfile(uid);
      setProfile(userProf);
      if (userProf) {
        const [bens, scheds] = await Promise.all([
          fetchBeneficiaries(uid),
          fetchScheduledPayments(uid),
        ]);
        setBeneficiaries(bens);
        setScheduledPayments(scheds);
      }
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    loadProfileAndLists(user.uid);
  }, [authReady, user, loadProfileAndLists]);

  const uid = user?.uid;
  const hasProfile = !!profile;

  useEffect(() => {
    if (!authReady || !uid || !hasProfile) return;

    const acctsQuery = query(
      collection(db, 'accounts'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const unsubAccounts = onSnapshot(
      acctsQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BankAccount, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis() ?? 0;
            const tb = b.createdAt?.toMillis() ?? 0;
            return ta - tb;
          });
        setAccounts(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'accounts')
    );

    const txQuery = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubTransactions = onSnapshot(
      txQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BankTransaction, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis() ?? Date.now();
            const tb = b.createdAt?.toMillis() ?? Date.now();
            return tb - ta;
          });
        setTransactions(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
    );

    const cardsQuery = query(
      collection(db, 'cards'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BankCard, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis() ?? 0;
            const tb = b.createdAt?.toMillis() ?? 0;
            return ta - tb;
          });
        setCards(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'cards')
    );

    return () => {
      unsubAccounts();
      unsubTransactions();
      unsubCards();
    };
  }, [authReady, uid, hasProfile]);

  const refreshBeneficiariesAndSchedules = useCallback(async () => {
    if (!uid) return;
    const [bens, scheds] = await Promise.all([
      fetchBeneficiaries(uid),
      fetchScheduledPayments(uid),
    ]);
    setBeneficiaries(bens);
    setScheduledPayments(scheds);
  }, [uid]);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 w-40 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-32 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  if (!profile) {
    return (
      <OnboardingGate
        user={user}
        onComplete={() => loadProfileAndLists(user.uid)}
      />
    );
  }

  const activeNavTitle = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Overview';

  const handleQuickDeposit = (accountId?: string) => {
    setTransferMode('deposit');
    setTransferAccountId(accountId);
    setTransferRecipient(undefined);
    setActiveTab('transfers');
  };

  const handleSendWireToBeneficiary = (recipientLabel: string) => {
    setTransferMode('wire');
    setTransferRecipient(recipientLabel);
    setActiveTab('transfers');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 justify-between no-print">
        <div>
          <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Meridian Bank
            </span>
          </div>

          <nav className="p-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {profile.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
              {profile.customerCode}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 max-w-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-4 z-10">
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Meridian Bank
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                        isActive
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                {darkMode ? 'Light Theme' : 'Dark Theme'}
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 lg:px-10 flex items-center justify-between gap-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                Meridian Bank
              </span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeNavTitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setTransferMode('internal');
              setTransferRecipient(undefined);
              setActiveTab('transfers');
            }}
            className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-emerald-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            New Transfer
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              accounts={accounts}
              transactions={transactions}
              cards={cards}
              scheduledPayments={scheduledPayments}
              onNavigate={(tab) => setActiveTab(tab)}
              onQuickDeposit={handleQuickDeposit}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              uid={user.uid}
              accounts={accounts}
              onQuickDeposit={handleQuickDeposit}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersView
              uid={user.uid}
              accounts={accounts}
              beneficiaries={beneficiaries}
              initialMode={transferMode}
              initialAccountId={transferAccountId}
              initialRecipientName={transferRecipient}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView accounts={accounts} transactions={transactions} />
          )}

          {activeTab === 'cards' && (
            <CardsView
              uid={user.uid}
              defaultHolderName={profile.displayName}
              accounts={accounts}
              cards={cards}
            />
          )}

          {activeTab === 'beneficiaries' && (
            <BeneficiariesView
              uid={user.uid}
              accounts={accounts}
              beneficiaries={beneficiaries}
              scheduledPayments={scheduledPayments}
              onRefresh={refreshBeneficiariesAndSchedules}
              onSendWireToBeneficiary={handleSendWireToBeneficiary}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BankingWorkspace />
    </ErrorBoundary>
  );
}
