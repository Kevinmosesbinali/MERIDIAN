import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';
import {
  advanceDateByCadence,
  generateAccountNumber,
  generateCustomerCode,
  generateId,
} from '../lib/format';
import {
  AccountStatus,
  AccountType,
  BankAccount,
  BankCard,
  Beneficiary,
  CardBrand,
  CardFormat,
  CardStatus,
  FIELD_LIMITS,
  OperationType,
  PaymentCadence,
  ScheduledPayment,
  ScheduledPaymentStatus,
  TransactionCategory,
  UserProfile,
} from '../types/banking';

function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function assertPositiveInt(cents: number, maxCents: number, label: string): number {
  const rounded = Math.round(cents);
  if (!Number.isInteger(rounded) || rounded <= 0 || rounded > maxCents) {
    throw new Error(`${label} must be a valid positive amount.`);
  }
  return rounded;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function provisionEmptyProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const displayName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Meridian Client', FIELD_LIMITS.DISPLAY_NAME_MAX);
    const email = sanitizeText(user.email || '', FIELD_LIMITS.EMAIL_MAX);
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      displayName,
      email,
      customerCode: generateCustomerCode(),
      baseCurrency: 'USD',
      initialized: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function provisionStarterBanking(user: User): Promise<void> {
  const batch = writeBatch(db);
  const uid = user.uid;
  const displayName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Meridian Client', FIELD_LIMITS.DISPLAY_NAME_MAX);
  const email = sanitizeText(user.email || '', FIELD_LIMITS.EMAIL_MAX);

  const checkingId = generateId('acc');
  const savingsId = generateId('acc');
  const cardVirtualId = generateId('crd');
  const cardPhysicalId = generateId('crd');
  const benId = generateId('ben');

  // 1. User Profile
  batch.set(doc(db, 'users', uid), {
    uid,
    displayName,
    email,
    customerCode: generateCustomerCode(),
    baseCurrency: 'USD',
    initialized: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Two Starter Accounts
  batch.set(doc(db, 'accounts', checkingId), {
    ownerId: uid,
    name: 'Operating Checking',
    type: 'checking' as AccountType,
    accountNumber: generateAccountNumber(),
    routingNumber: '021000021',
    currency: 'USD',
    balanceCents: 2485000,
    apyBps: 45,
    status: 'active' as AccountStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'accounts', savingsId), {
    ownerId: uid,
    name: 'Treasury Reserve',
    type: 'savings' as AccountType,
    accountNumber: generateAccountNumber(),
    routingNumber: '021000021',
    currency: 'USD',
    balanceCents: 6840000,
    apyBps: 435,
    status: 'active' as AccountStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3. Two Starter Cards
  batch.set(doc(db, 'cards', cardVirtualId), {
    ownerId: uid,
    accountId: checkingId,
    label: 'Cloud & SaaS Virtual',
    cardholderName: displayName.slice(0, 64),
    cardFormat: 'virtual' as CardFormat,
    brand: 'Visa' as CardBrand,
    last4: '4821',
    expiryMonth: 9,
    expiryYear: 2029,
    status: 'active' as CardStatus,
    monthlyLimitCents: 1500000,
    spentThisMonthCents: 124000,
    onlinePayments: true,
    internationalPayments: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'cards', cardPhysicalId), {
    ownerId: uid,
    accountId: checkingId,
    label: 'Executive Titanium',
    cardholderName: displayName.slice(0, 64),
    cardFormat: 'physical' as CardFormat,
    brand: 'Mastercard' as CardBrand,
    last4: '9104',
    expiryMonth: 11,
    expiryYear: 2030,
    status: 'active' as CardStatus,
    monthlyLimitCents: 2500000,
    spentThisMonthCents: 0,
    onlinePayments: true,
    internationalPayments: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 4. Four Starter Ledger Transactions
  batch.set(doc(db, 'transactions', generateId('tx')), {
    ownerId: uid,
    accountId: checkingId,
    counterpartyName: 'Meridian Treasury Clearing',
    type: 'deposit',
    category: 'Payroll' as TransactionCategory,
    direction: 'credit',
    amountCents: 4109000,
    balanceAfterCents: 4109000,
    memo: 'Opening liquidity settlement',
    status: 'settled',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', generateId('tx')), {
    ownerId: uid,
    accountId: checkingId,
    counterpartyAccountId: savingsId,
    counterpartyName: 'Treasury Reserve',
    type: 'transfer_out',
    category: 'Internal Transfer' as TransactionCategory,
    direction: 'debit',
    amountCents: 1500000,
    balanceAfterCents: 2609000,
    memo: 'Sweep to 4.35% APY reserve',
    status: 'settled',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', generateId('tx')), {
    ownerId: uid,
    accountId: savingsId,
    counterpartyAccountId: checkingId,
    counterpartyName: 'Operating Checking',
    type: 'transfer_in',
    category: 'Internal Transfer' as TransactionCategory,
    direction: 'credit',
    amountCents: 6840000,
    balanceAfterCents: 6840000,
    memo: 'Reserve treasury allocation',
    status: 'settled',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', generateId('tx')), {
    ownerId: uid,
    accountId: checkingId,
    counterpartyName: 'Amazon Web Services',
    type: 'card_purchase',
    category: 'Software & Cloud' as TransactionCategory,
    direction: 'debit',
    amountCents: 124000,
    balanceAfterCents: 2485000,
    memo: 'Production cloud infrastructure',
    status: 'settled',
    createdAt: serverTimestamp(),
  });

  // 5. One Saved Beneficiary (Total = 10 documents)
  batch.set(doc(db, 'beneficiaries', benId), {
    ownerId: uid,
    name: 'Northstar Logistics LLC',
    bankName: 'First Republic Commercial',
    routingNumber: '121000358',
    accountLast4: '7732',
    accountType: 'checking',
    nickname: 'Northstar Freight',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter_batch');
  }
}

export async function createBankAccount(
  uid: string,
  input: {
    name: string;
    type: AccountType;
    openingDepositCents: number;
  }
): Promise<string> {
  const cleanName = sanitizeText(input.name, FIELD_LIMITS.ACCOUNT_NAME_MAX);
  if (cleanName.length < FIELD_LIMITS.ACCOUNT_NAME_MIN) {
    throw new Error('Account name must be at least 2 characters.');
  }
  const depositCents = Math.max(0, Math.round(input.openingDepositCents));
  if (depositCents > FIELD_LIMITS.MAX_BALANCE_CENTS) {
    throw new Error('Opening deposit exceeds maximum account limit.');
  }

  const apyMap: Record<AccountType, number> = {
    checking: 45,
    savings: 435,
    vault: 485,
  };

  const accountId = generateId('acc');
  const batch = writeBatch(db);

  batch.set(doc(db, 'accounts', accountId), {
    ownerId: uid,
    name: cleanName,
    type: input.type,
    accountNumber: generateAccountNumber(),
    routingNumber: '021000021',
    currency: 'USD',
    balanceCents: depositCents,
    apyBps: apyMap[input.type],
    status: 'active' as AccountStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (depositCents > 0) {
    batch.set(doc(db, 'transactions', generateId('tx')), {
      ownerId: uid,
      accountId,
      counterpartyName: 'Opening Deposit',
      type: 'deposit',
      category: 'Payroll' as TransactionCategory,
      direction: 'credit',
      amountCents: depositCents,
      balanceAfterCents: depositCents,
      memo: `Initial funding for ${cleanName}`,
      status: 'settled',
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return accountId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accounts/${accountId}`);
  }
}

export async function updateAccountStatusOrName(
  accountId: string,
  updates: { name?: string; status?: AccountStatus }
): Promise<void> {
  const path = `accounts/${accountId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.name !== undefined) {
      const cleanName = sanitizeText(updates.name, FIELD_LIMITS.ACCOUNT_NAME_MAX);
      if (cleanName.length < FIELD_LIMITS.ACCOUNT_NAME_MIN) {
        throw new Error('Account name must be at least 2 characters.');
      }
      payload.name = cleanName;
    }
    if (updates.status !== undefined) {
      payload.status = updates.status;
    }
    await updateDoc(doc(db, 'accounts', accountId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function executeDeposit(
  uid: string,
  input: {
    accountId: string;
    amountCents: number;
    sourceName: string;
    category: TransactionCategory;
    memo: string;
  }
): Promise<void> {
  const amountCents = assertPositiveInt(input.amountCents, FIELD_LIMITS.MAX_TX_CENTS, 'Deposit amount');
  const sourceName = sanitizeText(input.sourceName, FIELD_LIMITS.COUNTERPARTY_MAX);
  if (sourceName.length < 2) throw new Error('Funding source name is required.');
  const memo = sanitizeText(input.memo || 'ACH Credit Deposit', FIELD_LIMITS.MEMO_MAX);

  const accountRef = doc(db, 'accounts', input.accountId);
  const txRef = doc(db, 'transactions', generateId('tx'));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(accountRef);
      if (!snap.exists()) throw new Error('Target account not found.');
      const account = snap.data() as BankAccount;
      if (account.ownerId !== uid) throw new Error('Unauthorized account access.');
      if (account.status !== 'active') throw new Error('Account must be active to receive deposits.');

      const newBalance = account.balanceCents + amountCents;
      if (newBalance > FIELD_LIMITS.MAX_BALANCE_CENTS) {
        throw new Error('Deposit would exceed maximum account balance.');
      }

      tx.update(accountRef, {
        balanceCents: newBalance,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        ownerId: uid,
        accountId: input.accountId,
        counterpartyName: sourceName,
        type: 'deposit',
        category: input.category,
        direction: 'credit',
        amountCents,
        balanceAfterCents: newBalance,
        memo,
        status: 'settled',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `accounts/${input.accountId}`);
  }
}

export async function executeInternalTransfer(
  uid: string,
  input: {
    fromAccountId: string;
    toAccountId: string;
    amountCents: number;
    memo: string;
  }
): Promise<void> {
  if (input.fromAccountId === input.toAccountId) {
    throw new Error('Source and destination accounts must be different.');
  }
  const amountCents = assertPositiveInt(input.amountCents, FIELD_LIMITS.MAX_TX_CENTS, 'Transfer amount');
  const memo = sanitizeText(input.memo || 'Internal account transfer', FIELD_LIMITS.MEMO_MAX);

  const fromRef = doc(db, 'accounts', input.fromAccountId);
  const toRef = doc(db, 'accounts', input.toAccountId);
  const outTxRef = doc(db, 'transactions', generateId('tx'));
  const inTxRef = doc(db, 'transactions', generateId('tx'));

  try {
    await runTransaction(db, async (tx) => {
      const fromSnap = await tx.get(fromRef);
      const toSnap = await tx.get(toRef);
      if (!fromSnap.exists() || !toSnap.exists()) {
        throw new Error('Selected account was not found.');
      }
      const fromAcct = fromSnap.data() as BankAccount;
      const toAcct = toSnap.data() as BankAccount;

      if (fromAcct.ownerId !== uid || toAcct.ownerId !== uid) {
        throw new Error('Unauthorized account transfer.');
      }
      if (fromAcct.status !== 'active' || toAcct.status !== 'active') {
        throw new Error('Both accounts must be active to complete a transfer.');
      }
      if (fromAcct.balanceCents < amountCents) {
        throw new Error('Insufficient available funds in source account.');
      }

      const nextFromBal = fromAcct.balanceCents - amountCents;
      const nextToBal = toAcct.balanceCents + amountCents;
      if (nextToBal > FIELD_LIMITS.MAX_BALANCE_CENTS) {
        throw new Error('Destination balance would exceed limit.');
      }

      tx.update(fromRef, {
        balanceCents: nextFromBal,
        updatedAt: serverTimestamp(),
      });
      tx.update(toRef, {
        balanceCents: nextToBal,
        updatedAt: serverTimestamp(),
      });

      tx.set(outTxRef, {
        ownerId: uid,
        accountId: input.fromAccountId,
        counterpartyAccountId: input.toAccountId,
        counterpartyName: toAcct.name,
        type: 'transfer_out',
        category: 'Internal Transfer',
        direction: 'debit',
        amountCents,
        balanceAfterCents: nextFromBal,
        memo,
        status: 'settled',
        createdAt: serverTimestamp(),
      });

      tx.set(inTxRef, {
        ownerId: uid,
        accountId: input.toAccountId,
        counterpartyAccountId: input.fromAccountId,
        counterpartyName: fromAcct.name,
        type: 'transfer_in',
        category: 'Internal Transfer',
        direction: 'credit',
        amountCents,
        balanceAfterCents: nextToBal,
        memo,
        status: 'settled',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `accounts/${input.fromAccountId}`);
  }
}

export async function executeExternalPayout(
  uid: string,
  input: {
    fromAccountId: string;
    recipientName: string;
    category: TransactionCategory;
    amountCents: number;
    memo: string;
  }
): Promise<void> {
  const amountCents = assertPositiveInt(input.amountCents, FIELD_LIMITS.MAX_TX_CENTS, 'Payment amount');
  const recipientName = sanitizeText(input.recipientName, FIELD_LIMITS.COUNTERPARTY_MAX);
  if (recipientName.length < 2) throw new Error('Recipient name is required.');
  const memo = sanitizeText(input.memo || 'Wire / ACH settlement', FIELD_LIMITS.MEMO_MAX);

  const fromRef = doc(db, 'accounts', input.fromAccountId);
  const txRef = doc(db, 'transactions', generateId('tx'));

  try {
    await runTransaction(db, async (tx) => {
      const fromSnap = await tx.get(fromRef);
      if (!fromSnap.exists()) throw new Error('Funding account not found.');
      const fromAcct = fromSnap.data() as BankAccount;
      if (fromAcct.ownerId !== uid) throw new Error('Unauthorized account access.');
      if (fromAcct.status !== 'active') throw new Error('Funding account must be active.');
      if (fromAcct.balanceCents < amountCents) {
        throw new Error('Insufficient available funds for payout.');
      }

      const nextBal = fromAcct.balanceCents - amountCents;
      tx.update(fromRef, {
        balanceCents: nextBal,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        ownerId: uid,
        accountId: input.fromAccountId,
        counterpartyName: recipientName,
        type: 'wire',
        category: input.category,
        direction: 'debit',
        amountCents,
        balanceAfterCents: nextBal,
        memo,
        status: 'settled',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `accounts/${input.fromAccountId}`);
  }
}

export async function issueBankCard(
  uid: string,
  input: {
    accountId: string;
    label: string;
    cardholderName: string;
    cardFormat: CardFormat;
    brand: CardBrand;
    monthlyLimitCents: number;
  }
): Promise<void> {
  const label = sanitizeText(input.label, FIELD_LIMITS.CARD_LABEL_MAX);
  const cardholderName = sanitizeText(input.cardholderName, 64);
  if (label.length < 2 || cardholderName.length < 2) {
    throw new Error('Card label and cardholder name are required.');
  }
  const monthlyLimitCents = Math.min(
    FIELD_LIMITS.MAX_CARD_LIMIT_CENTS,
    Math.max(FIELD_LIMITS.MIN_CARD_LIMIT_CENTS, Math.round(input.monthlyLimitCents))
  );
  const last4 = String(Math.floor(1000 + Math.random() * 9000));
  const cardId = generateId('crd');

  try {
    await setDoc(doc(db, 'cards', cardId), {
      ownerId: uid,
      accountId: input.accountId,
      label,
      cardholderName,
      cardFormat: input.cardFormat,
      brand: input.brand,
      last4,
      expiryMonth: 12,
      expiryYear: 2030,
      status: 'active' as CardStatus,
      monthlyLimitCents,
      spentThisMonthCents: 0,
      onlinePayments: true,
      internationalPayments: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cards/${cardId}`);
  }
}

export async function updateCardControls(
  cardId: string,
  updates: {
    label?: string;
    status?: CardStatus;
    monthlyLimitCents?: number;
    onlinePayments?: boolean;
    internationalPayments?: boolean;
  }
): Promise<void> {
  const path = `cards/${cardId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.label !== undefined) {
      payload.label = sanitizeText(updates.label, FIELD_LIMITS.CARD_LABEL_MAX);
    }
    if (updates.status !== undefined) {
      payload.status = updates.status;
    }
    if (updates.monthlyLimitCents !== undefined) {
      payload.monthlyLimitCents = Math.min(
        FIELD_LIMITS.MAX_CARD_LIMIT_CENTS,
        Math.max(FIELD_LIMITS.MIN_CARD_LIMIT_CENTS, Math.round(updates.monthlyLimitCents))
      );
    }
    if (updates.onlinePayments !== undefined) {
      payload.onlinePayments = updates.onlinePayments;
    }
    if (updates.internationalPayments !== undefined) {
      payload.internationalPayments = updates.internationalPayments;
    }
    await updateDoc(doc(db, 'cards', cardId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function executeCardPurchase(
  uid: string,
  input: {
    cardId: string;
    merchantName: string;
    category: TransactionCategory;
    amountCents: number;
    memo: string;
  }
): Promise<void> {
  const amountCents = assertPositiveInt(input.amountCents, FIELD_LIMITS.MAX_TX_CENTS, 'Purchase amount');
  const merchantName = sanitizeText(input.merchantName, FIELD_LIMITS.COUNTERPARTY_MAX);
  if (merchantName.length < 2) throw new Error('Merchant name is required.');
  const memo = sanitizeText(input.memo || 'Card authorization', FIELD_LIMITS.MEMO_MAX);

  const cardRef = doc(db, 'cards', input.cardId);
  const txRef = doc(db, 'transactions', generateId('tx'));

  try {
    await runTransaction(db, async (tx) => {
      const cardSnap = await tx.get(cardRef);
      if (!cardSnap.exists()) throw new Error('Card not found.');
      const card = cardSnap.data() as BankCard;
      if (card.ownerId !== uid) throw new Error('Unauthorized card access.');
      if (card.status !== 'active') throw new Error('Card is frozen or cancelled.');
      if (card.spentThisMonthCents + amountCents > card.monthlyLimitCents) {
        throw new Error('Charge exceeds card monthly spend limit.');
      }

      const acctRef = doc(db, 'accounts', card.accountId);
      const acctSnap = await tx.get(acctRef);
      if (!acctSnap.exists()) throw new Error('Linked account not found.');
      const acct = acctSnap.data() as BankAccount;
      if (acct.status !== 'active') throw new Error('Linked account is not active.');
      if (acct.balanceCents < amountCents) {
        throw new Error('Insufficient funds in linked checking account.');
      }

      const nextBal = acct.balanceCents - amountCents;
      const nextSpent = card.spentThisMonthCents + amountCents;

      tx.update(acctRef, {
        balanceCents: nextBal,
        updatedAt: serverTimestamp(),
      });
      tx.update(cardRef, {
        spentThisMonthCents: nextSpent,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        ownerId: uid,
        accountId: card.accountId,
        counterpartyName: merchantName,
        type: 'card_purchase',
        category: input.category,
        direction: 'debit',
        amountCents,
        balanceAfterCents: nextBal,
        memo: `${memo} (•••• ${card.last4})`.slice(0, FIELD_LIMITS.MEMO_MAX),
        status: 'settled',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cards/${input.cardId}`);
  }
}

export async function fetchBeneficiaries(uid: string): Promise<Beneficiary[]> {
  try {
    const q = query(collection(db, 'beneficiaries'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Beneficiary, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'beneficiaries');
  }
}

export async function addBeneficiary(
  uid: string,
  input: {
    name: string;
    bankName: string;
    routingNumber: string;
    accountLast4: string;
    accountType: 'checking' | 'savings';
    nickname: string;
  }
): Promise<void> {
  const name = sanitizeText(input.name, 80);
  const bankName = sanitizeText(input.bankName, FIELD_LIMITS.BANK_NAME_MAX);
  const nickname = sanitizeText(input.nickname, FIELD_LIMITS.NICKNAME_MAX);
  if (name.length < 2 || bankName.length < 2) {
    throw new Error('Recipient name and bank name are required.');
  }
  if (!FIELD_LIMITS.ROUTING_PATTERN.test(input.routingNumber)) {
    throw new Error('Routing number must be exactly 9 digits.');
  }
  if (!FIELD_LIMITS.LAST4_PATTERN.test(input.accountLast4)) {
    throw new Error('Account last 4 must be exactly 4 digits.');
  }

  const benId = generateId('ben');
  try {
    await setDoc(doc(db, 'beneficiaries', benId), {
      ownerId: uid,
      name,
      bankName,
      routingNumber: input.routingNumber,
      accountLast4: input.accountLast4,
      accountType: input.accountType,
      nickname,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `beneficiaries/${benId}`);
  }
}

export async function deleteBeneficiary(beneficiaryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'beneficiaries', beneficiaryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `beneficiaries/${beneficiaryId}`);
  }
}

export async function fetchScheduledPayments(uid: string): Promise<ScheduledPayment[]> {
  try {
    const q = query(collection(db, 'scheduledPayments'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduledPayment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'scheduledPayments');
  }
}

export async function createScheduledPayment(
  uid: string,
  input: {
    accountId: string;
    recipientName: string;
    category: TransactionCategory;
    amountCents: number;
    cadence: PaymentCadence;
    nextRunDate: string;
  }
): Promise<void> {
  const recipientName = sanitizeText(input.recipientName, 80);
  if (recipientName.length < 2) throw new Error('Recipient name is required.');
  const amountCents = assertPositiveInt(input.amountCents, 100000000, 'Scheduled amount');
  if (!FIELD_LIMITS.DATE_PATTERN.test(input.nextRunDate)) {
    throw new Error('Invalid scheduled date.');
  }

  const paymentId = generateId('sch');
  try {
    await setDoc(doc(db, 'scheduledPayments', paymentId), {
      ownerId: uid,
      accountId: input.accountId,
      recipientName,
      category: input.category,
      amountCents,
      cadence: input.cadence,
      nextRunDate: input.nextRunDate,
      status: 'active' as ScheduledPaymentStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `scheduledPayments/${paymentId}`);
  }
}

export async function toggleScheduledPaymentStatus(
  paymentId: string,
  nextStatus: ScheduledPaymentStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'scheduledPayments', paymentId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `scheduledPayments/${paymentId}`);
  }
}

export async function executeScheduledPaymentNow(
  uid: string,
  payment: ScheduledPayment
): Promise<void> {
  const payRef = doc(db, 'scheduledPayments', payment.id);
  const acctRef = doc(db, 'accounts', payment.accountId);
  const txRef = doc(db, 'transactions', generateId('tx'));

  try {
    await runTransaction(db, async (tx) => {
      const acctSnap = await tx.get(acctRef);
      if (!acctSnap.exists()) throw new Error('Funding account not found.');
      const acct = acctSnap.data() as BankAccount;
      if (acct.ownerId !== uid) throw new Error('Unauthorized account access.');
      if (acct.status !== 'active') throw new Error('Funding account must be active.');
      if (acct.balanceCents < payment.amountCents) {
        throw new Error('Insufficient funds to execute scheduled payment.');
      }

      const nextBal = acct.balanceCents - payment.amountCents;
      const nextDate = advanceDateByCadence(payment.nextRunDate, payment.cadence);

      tx.update(acctRef, {
        balanceCents: nextBal,
        updatedAt: serverTimestamp(),
      });
      tx.update(payRef, {
        nextRunDate: nextDate,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        ownerId: uid,
        accountId: payment.accountId,
        counterpartyName: payment.recipientName,
        type: 'scheduled_payment',
        category: payment.category,
        direction: 'debit',
        amountCents: payment.amountCents,
        balanceAfterCents: nextBal,
        memo: `Recurring ${payment.cadence} settlement`,
        status: 'settled',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `scheduledPayments/${payment.id}`);
  }
}

export async function deleteScheduledPayment(paymentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'scheduledPayments', paymentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `scheduledPayments/${paymentId}`);
  }
}
