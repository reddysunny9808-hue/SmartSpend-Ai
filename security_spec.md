# SmartSpend AI — Firestore Security Specification (Phase 0 TDD)

## 1. Master Source of Truth & Data Invariants
- **Master Document**: `/users/{userId}` represents each authenticated user's private financial workspace (preferences + budgets).
- **Subcollections**:
  - `/users/{userId}/transactions/{transactionId}` — Private INR income/expense ledger entries.
  - `/users/{userId}/assistantMessages/{messageId}` — Private AI financial assistant chat messages.
- **Core Invariants**:
  1. Only authenticated users with `request.auth.token.email_verified == true` may read or write their own `/users/{userId}` tree.
  2. No user can read, list, create, update, or delete another user's workspace, transactions, or assistant messages.
  3. Subcollection writes (`transactions`, `assistantMessages`) require the parent `/users/{userId}` document to exist (Master Gate).
  4. `userId` and `createdAt` are strictly immutable after document creation.
  5. All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time` (server timestamps).
  6. All string fields enforce strict `.size()` caps and ID/date regex patterns; all numeric amounts/limits enforce safe ranges; no shadow/ghost fields are allowed (`hasOnly`).
  7. Assistant messages are append-only (no `update` permitted).
  8. Default catch-all denies all unmatched paths (`match /{document=**} { allow read, write: if false; }`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Unauthenticated client reading `/users/alice/transactions/tx-1`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creating `/users/alice`.
3. **Cross-User Read (PII/Ledger Leak)**: Authenticated user `bob` attempting `get` or `list` on `/users/alice/transactions`.
4. **Identity Spoofing on Create**: User `bob` writing `/users/bob/transactions/tx-1` with `{ userId: "alice", ... }`.
5. **Shadow / Ghost Field Injection**: User `alice` creating a transaction with an extra undeclared field `{ isAdmin: true }`.
6. **Orphaned Subcollection Write**: User `alice` writing `/users/alice/transactions/tx-1` before `/users/alice` exists.
7. **Immutable Field Tampering (`createdAt`)**: User `alice` updating a transaction and modifying `createdAt`.
8. **Immutable Owner Transfer (`userId`)**: User `alice` updating `/users/alice/transactions/tx-1` to change `userId` to `"bob"`.
9. **Client Timestamp Forgery**: User `alice` creating a transaction with a forged client-supplied `createdAt` instead of `request.time`.
10. **ID Poisoning**: User `alice` creating a transaction with an invalid or >128-char ID like `"../admin/pwn"`.
11. **Value Poisoning / Resource Exhaustion**: User `alice` updating `description` with a 500-char string (`> 120`) or `amount: -500` or `amount: 999999999999`.
12. **Forbidden Update on Immutable Collection**: User `alice` attempting `update` on `/users/alice/assistantMessages/msg-1`.
