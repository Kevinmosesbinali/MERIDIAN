# Meridian Bank Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `users/{userId}` holds customer email and profile metadata and is readable/writable exclusively by `request.auth.uid == userId` with `email_verified == true`.
2. **Account Solvency & Non-Negative Balances**: Every `accounts/{accountId}` document must have an integer `balanceCents` between `0` and `10000000000` ($100M ceiling) and belongs strictly to `ownerId == request.auth.uid`.
3. **Immutable Ledger Integrity**: `transactions/{transactionId}` entries cannot exist without an active parent `accounts/{accountId}` owned by `request.auth.uid` (verified via `existsAfter`/`getAfter`), must carry positive integer `amountCents`, and are strictly append-only (`update` and `delete` denied).
4. **Card-to-Account Referential Sync**: `cards/{cardId}` cannot be issued without an existing/created `accounts/{accountId}` owned by `request.auth.uid`, and `spentThisMonthCents` cannot exceed `monthlyLimitCents` or be negative.
5. **Temporal & Identity Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`; `ownerId` and `createdAt` are immutable across all updates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Account Create**: Authenticated User A attempts to create `/accounts/acc_1` with `ownerId: "user_b"`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}`. -> `PERMISSION_DENIED`
3. **Shadow Ghost Field Injection**: User A attempts to create `/accounts/acc_1` with an extra field `isVipAdmin: true`. -> `PERMISSION_DENIED`
4. **Negative Balance Overdraft Exploit**: User A attempts to update `/accounts/acc_1` setting `balanceCents: -5000`. -> `PERMISSION_DENIED`
5. **Orphaned Transaction Creation**: User A attempts to create `/transactions/tx_1` referencing a non-existent `accountId: "ghost_acc"`. -> `PERMISSION_DENIED`
6. **Cross-Tenant Transaction Forgery**: User A attempts to create `/transactions/tx_1` referencing User B's `accountId`. -> `PERMISSION_DENIED`
7. **Ledger Tampering (Update)**: User A attempts to update `amountCents` on settled `/transactions/tx_1`. -> `PERMISSION_DENIED`
8. **Ledger Erasure (Delete)**: User A attempts to delete `/transactions/tx_1`. -> `PERMISSION_DENIED`
9. **Path Variable Poisoning**: User A attempts to create `/accounts/bad!id$with*chars_and_1500_bytes...`. -> `PERMISSION_DENIED`
10. **Frozen Account Balance Mutation**: User A attempts to adjust `balanceCents` on an account whose existing `status` is `'frozen'`. -> `PERMISSION_DENIED`
11. **Blanket List Query Scraping**: User A attempts to `list` `/accounts` without `where('ownerId', '==', uid)` filter. -> `PERMISSION_DENIED`
12. **Client-Forged Timestamp**: User A attempts to create `/beneficiaries/ben_1` with `createdAt` set to a past client date instead of `request.time`. -> `PERMISSION_DENIED`

## 3. Verification
All 12 adversarial payloads are codified in `firestore.rules.test.ts` and validated against the hardened ruleset.
