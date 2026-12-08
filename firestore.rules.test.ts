/**
 * Phase 0 Dirty Dozen Security Rule Verification Specification
 * Covers all 12 adversarial payloads against Meridian Bank Firestore rules.
 */
export interface AdversarialCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'delete' | 'list';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const dirtyDozenCases: AdversarialCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Account Create',
    collection: 'accounts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'victim_uid',
      name: 'Spoofed Checking',
      type: 'checking',
      accountNumber: '8842-1049-9999',
      routingNumber: '021000021',
      currency: 'USD',
      balanceCents: 100000,
      apyBps: 50,
      status: 'active',
    },
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'unverified_uid',
      displayName: 'Unverified User',
      email: 'unverified@example.com',
      customerCode: 'MRD-102938',
      baseCurrency: 'USD',
      initialized: true,
    },
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    collection: 'accounts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'user_a',
      name: 'Checking',
      type: 'checking',
      accountNumber: '8842-1049-1001',
      routingNumber: '021000021',
      currency: 'USD',
      balanceCents: 0,
      apyBps: 50,
      status: 'active',
      isVipAdmin: true,
    },
  },
  {
    id: 4,
    name: 'Negative Balance Overdraft Exploit',
    collection: 'accounts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      balanceCents: -5000,
    },
  },
  {
    id: 5,
    name: 'Orphaned Transaction Creation',
    collection: 'transactions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'user_a',
      accountId: 'non_existent_account',
      counterpartyName: 'Ghost Vendor',
      type: 'wire',
      category: 'Vendor Payout',
      direction: 'debit',
      amountCents: 2500,
      balanceAfterCents: 0,
      memo: 'Orphan test',
      status: 'settled',
    },
  },
  {
    id: 6,
    name: 'Cross-Tenant Transaction Forgery',
    collection: 'transactions',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'user_a',
      accountId: 'user_b_account_id',
      counterpartyName: 'Attacker',
      type: 'wire',
      category: 'Wire Settlement',
      direction: 'debit',
      amountCents: 50000,
      balanceAfterCents: 1000,
      memo: 'Cross-tenant drain',
      status: 'settled',
    },
  },
  {
    id: 7,
    name: 'Ledger Tampering (Update)',
    collection: 'transactions',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      amountCents: 1,
    },
  },
  {
    id: 8,
    name: 'Ledger Erasure (Delete)',
    collection: 'transactions',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: {},
  },
  {
    id: 9,
    name: 'Path Variable Poisoning',
    collection: 'accounts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      documentId: 'invalid!id$with*symbols',
    },
  },
  {
    id: 10,
    name: 'Frozen Account Balance Mutation',
    collection: 'accounts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      balanceCents: 999999,
      existingStatus: 'frozen',
    },
  },
  {
    id: 11,
    name: 'Blanket List Query Scraping',
    collection: 'accounts',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: {
      queryFilter: 'none',
    },
  },
  {
    id: 12,
    name: 'Client-Forged Timestamp',
    collection: 'beneficiaries',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      ownerId: 'user_a',
      name: 'Vendor LLC',
      bankName: 'First National',
      routingNumber: '021000021',
      accountLast4: '4421',
      accountType: 'checking',
      nickname: 'Vendor',
      createdAt: '2020-01-01T00:00:00Z',
    },
  },
];
