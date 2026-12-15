/**
 * SmartSpend AI — Phase 0 Payload-First Security Rule Test Specification
 *
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 * Each test case models a concrete Firestore request and asserts PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; emailVerified: boolean } | null;
  operation: "get" | "list" | "create" | "update" | "delete";
  path: string;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated transaction read",
    actor: null,
    operation: "get",
    path: "/users/alice/transactions/tx-1",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Unverified email workspace create",
    actor: { uid: "alice", emailVerified: false },
    operation: "create",
    path: "/users/alice",
    payload: {
      userId: "alice",
      displayName: "Alice",
      roleLabel: "Student",
      theme: "light",
      savingsGoal: 10000,
      budgetAlertThreshold: 80,
      monthlyLimit: 32000,
      dailyLimit: 1200,
      categoryLimits: { food: 9000 },
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Cross-user ledger list scraping",
    actor: { uid: "bob", emailVerified: true },
    operation: "list",
    path: "/users/alice/transactions",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Identity spoofing on transaction create",
    actor: { uid: "bob", emailVerified: true },
    operation: "create",
    path: "/users/bob/transactions/tx-1",
    payload: {
      userId: "alice",
      amount: 500,
      date: "2026-12-14",
      description: "Spoofed",
      type: "expense",
      category: "food",
      isDemo: false,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Shadow field injection on transaction create",
    actor: { uid: "alice", emailVerified: true },
    operation: "create",
    path: "/users/alice/transactions/tx-2",
    payload: {
      userId: "alice",
      amount: 500,
      date: "2026-12-14",
      description: "Ghost field test",
      type: "expense",
      category: "food",
      isDemo: false,
      isAdmin: true,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Orphaned transaction write without parent user workspace",
    actor: { uid: "charlie", emailVerified: true },
    operation: "create",
    path: "/users/charlie/transactions/tx-orphan",
    payload: {
      userId: "charlie",
      amount: 250,
      date: "2026-12-14",
      description: "Orphan entry",
      type: "expense",
      category: "food",
      isDemo: false,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Immutable createdAt modification during update",
    actor: { uid: "alice", emailVerified: true },
    operation: "update",
    path: "/users/alice/transactions/tx-1",
    payload: {
      createdAt: "2020-01-01T00:00:00Z",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Immutable userId ownership transfer during update",
    actor: { uid: "alice", emailVerified: true },
    operation: "update",
    path: "/users/alice/transactions/tx-1",
    payload: {
      userId: "bob",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Forged client timestamp on create",
    actor: { uid: "alice", emailVerified: true },
    operation: "create",
    path: "/users/alice/transactions/tx-3",
    payload: {
      userId: "alice",
      amount: 120,
      date: "2026-12-14",
      description: "Forged timestamp",
      type: "expense",
      category: "food",
      isDemo: false,
      createdAt: "1999-01-01T00:00:00Z",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Document ID poisoning (>128 chars or illegal characters)",
    actor: { uid: "alice", emailVerified: true },
    operation: "create",
    path: "/users/alice/transactions/bad..id$poison",
    payload: {
      userId: "alice",
      amount: 100,
      date: "2026-12-14",
      description: "Bad ID",
      type: "expense",
      category: "food",
      isDemo: false,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Value poisoning: negative amount and oversized description",
    actor: { uid: "alice", emailVerified: true },
    operation: "update",
    path: "/users/alice/transactions/tx-1",
    payload: {
      amount: -500,
      description: "x".repeat(500),
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Forbidden update on append-only assistantMessages collection",
    actor: { uid: "alice", emailVerified: true },
    operation: "update",
    path: "/users/alice/assistantMessages/msg-1",
    payload: {
      text: "Tampered assistant reply",
    },
    expected: "PERMISSION_DENIED",
  },
];
