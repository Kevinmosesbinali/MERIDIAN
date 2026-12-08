import { Timestamp } from 'firebase/firestore';

export type AccountType = 'checking' | 'savings' | 'vault';
export type AccountStatus = 'active' | 'frozen' | 'closed';

export type TransactionType =
  | 'transfer_in'
  | 'transfer_out'
  | 'deposit'
  | 'wire'
  | 'card_purchase'
  | 'scheduled_payment';

export type TransactionDirection = 'credit' | 'debit';
export type TransactionStatus = 'settled' | 'pending' | 'reversed';

export type TransactionCategory =
  | 'Payroll'
  | 'Internal Transfer'
  | 'Wire Settlement'
  | 'Software & Cloud'
  | 'Travel'
  | 'Utilities'
  | 'Dining'
  | 'Treasury Yield'
  | 'Vendor Payout';

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  'Payroll',
  'Internal Transfer',
  'Wire Settlement',
  'Software & Cloud',
  'Travel',
  'Utilities',
  'Dining',
  'Treasury Yield',
  'Vendor Payout',
];

export type CardFormat = 'virtual' | 'physical';
export type CardBrand = 'Visa' | 'Mastercard';
export type CardStatus = 'active' | 'frozen' | 'cancelled';

export type PaymentCadence = 'weekly' | 'monthly' | 'quarterly';
export type ScheduledPaymentStatus = 'active' | 'paused';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  customerCode: string;
  baseCurrency: 'USD';
  initialized: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BankAccount {
  id: string;
  ownerId: string;
  name: string;
  type: AccountType;
  accountNumber: string;
  routingNumber: string;
  currency: 'USD';
  balanceCents: number;
  apyBps: number;
  status: AccountStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BankTransaction {
  id: string;
  ownerId: string;
  accountId: string;
  counterpartyAccountId?: string;
  counterpartyName: string;
  type: TransactionType;
  category: TransactionCategory;
  direction: TransactionDirection;
  amountCents: number;
  balanceAfterCents: number;
  memo: string;
  status: TransactionStatus;
  createdAt: Timestamp | null;
}

export interface BankCard {
  id: string;
  ownerId: string;
  accountId: string;
  label: string;
  cardholderName: string;
  cardFormat: CardFormat;
  brand: CardBrand;
  last4: string;
  expiryMonth: number;
  expiryYear: number;
  status: CardStatus;
  monthlyLimitCents: number;
  spentThisMonthCents: number;
  onlinePayments: boolean;
  internationalPayments: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Beneficiary {
  id: string;
  ownerId: string;
  name: string;
  bankName: string;
  routingNumber: string;
  accountLast4: string;
  accountType: 'checking' | 'savings';
  nickname: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ScheduledPayment {
  id: string;
  ownerId: string;
  accountId: string;
  recipientName: string;
  category: TransactionCategory;
  amountCents: number;
  cadence: PaymentCadence;
  nextRunDate: string;
  status: ScheduledPaymentStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const FIELD_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 120,
  ACCOUNT_NAME_MIN: 2,
  ACCOUNT_NAME_MAX: 60,
  ROUTING_PATTERN: /^[0-9]{9}$/,
  LAST4_PATTERN: /^[0-9]{4}$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  COUNTERPARTY_MAX: 80,
  MEMO_MAX: 140,
  CARD_LABEL_MAX: 48,
  BANK_NAME_MAX: 80,
  NICKNAME_MAX: 40,
  MAX_BALANCE_CENTS: 10000000000,
  MAX_TX_CENTS: 1000000000,
  MIN_CARD_LIMIT_CENTS: 10000,
  MAX_CARD_LIMIT_CENTS: 100000000,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
