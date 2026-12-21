import type { Budget } from '../core/models/budget.model';
import type { Household, HouseholdInvitation } from '../core/models/household.model';
import type { LedgerTransaction } from '../core/models/ledger.model';
import type { AppNotification } from '../core/models/notification.model';

export function createMockHousehold(overrides: Partial<Household> = {}): Household {
  return {
    id: 'household-1',
    name: 'Test Household',
    status: 'ACTIVE',
    baseCurrencies: ['USD', 'PEN'],
    balancesByCurrency: { USD: 150000, PEN: 50000 },
    ownerId: 'user-1',
    members: {
      'user-1': {
        userId: 'user-1',
        role: 'PRIMARY_OWNER',
        displayName: 'Test Owner',
        email: 'owner@example.com',
        status: 'ACTIVE',
      },
    },
    memberIds: ['user-1'],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

export function createMockHouseholdInvitation(
  overrides: Partial<HouseholdInvitation> = {},
): HouseholdInvitation {
  return {
    id: 'invitation-1',
    householdId: 'household-1',
    householdName: 'Test Household',
    inviterId: 'user-1',
    inviterName: 'Test Owner',
    invitedEmail: 'partner@example.com',
    role: 'CO_OWNER',
    status: 'PENDING',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

export function createMockBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: 'budget-1',
    householdId: 'household-1',
    title: 'Groceries',
    initialAmountCents: 50000,
    currentBalanceCents: 35000,
    currency: 'USD',
    status: 'ACTIVE',
    ownerId: 'user-1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

export function createMockTransaction(
  overrides: Partial<LedgerTransaction> = {},
): LedgerTransaction {
  return {
    id: 'tx-1',
    householdId: 'household-1',
    budgetId: 'budget-1',
    type: 'SPENDING',
    status: 'COMMITTED',
    amountCents: 15000,
    balanceAfterCents: 35000,
    category: 'Food',
    note: 'Weekly groceries',
    transactionDate: '2026-01-02T12:00:00Z',
    createdBy: 'user-1',
    createdByName: 'Test Owner',
    createdAt: '2026-01-02T12:00:00Z',
    ...overrides,
  };
}

export function createMockNotification(
  overrides: Partial<AppNotification> = {},
): AppNotification {
  return {
    id: 'notif-1',
    householdId: 'household-1',
    recipientId: 'user-1',
    actorId: 'user-2',
    budgetId: 'budget-1',
    budgetTitle: 'Groceries',
    type: 'TRANSACTION_LOGGED',
    title: 'New expense',
    message: 'Logged $150.00 in Groceries',
    isRead: false,
    createdAt: '2026-01-02T12:00:00Z',
    ...overrides,
  };
}
