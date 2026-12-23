import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DashboardComponent } from './dashboard.component';
import { HouseholdService } from '../../core/services/household.service';
import { BudgetService } from '../../core/services/budget.service';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/services/auth.service';
import { createMockHousehold } from '../../testing/factories';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  const mockHousehold = createMockHousehold({
    id: 'hh_123',
    name: 'Mendoza Family',
    baseCurrencies: ['PEN', 'USD'],
    balancesByCurrency: { PEN: 1420000, USD: 85000 },
    ownerId: 'usr_carlos_123',
    members: {},
    memberIds: ['usr_carlos_123'],
  });

  const sharedHousehold = createMockHousehold({
    id: 'hh_shared',
    name: 'Partner Family',
    baseCurrencies: ['PEN'],
    balancesByCurrency: { PEN: 50000 },
    ownerId: 'usr_partner_456',
    members: {
      usr_partner_456: {
        userId: 'usr_partner_456',
        role: 'PRIMARY_OWNER',
        displayName: 'Maria',
        email: 'maria@example.com',
        status: 'ACTIVE',
      },
    },
    memberIds: ['usr_partner_456', 'usr_carlos_123'],
  });

  const mockHouseholdService = {
    listHouseholds: vi.fn(() => of([mockHousehold, sharedHousehold])),
    getCurrentHousehold: vi.fn(() => of(mockHousehold)),
    setActiveHousehold: vi.fn(() => of(sharedHousehold)),
    getPendingInvitations: vi.fn(() => of([])),
    createHousehold: vi.fn(() => of(mockHousehold)),
    acceptInvitation: vi.fn(() => of(sharedHousehold)),
    declineInvitation: vi.fn(() => of(undefined)),
  };

  const mockBudgetService = {
    listBudgets: () => of({ items: [], nextCursor: undefined }),
    getSummary: () => of({ balancesByCurrency: { PEN: 1420000, USD: 85000 }, activeCount: 0 }),
    listTransactions: () => of([]),
    logTransaction: () => of({}),
    transferFunds: () => of({}),
    voidTransaction: () => of({}),
  };

  const mockNotificationService = {
    getFeed: () => of({ items: [], nextCursor: undefined }),
    markAsRead: () => of({ id: 'n1', isRead: true }),
    markAllAsRead: () => of({ updatedCount: 0 }),
  };

  const mockAuthService = {
    user: signal({ uid: 'usr_carlos_123', email: 'carlos@example.com', displayName: 'Carlos' }),
    getToken: () => Promise.resolve('mock-token'),
    logout: () => of(undefined),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: HouseholdService, useValue: mockHouseholdService },
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('creates and loads household liquidity', async () => {
    await component.loadAll();
    await fixture.whenStable();

    expect(component).toBeTruthy();
    expect(component.household()?.name).toBe('Mendoza Family');
    expect(component.currenciesList()).toEqual(['PEN', 'USD']);
    expect(component.ownedHouseholds().length).toBe(1);
    expect(component.sharedHouseholds().length).toBe(1);
    expect(component.activeHouseholdRoleLabel()).toBe('Owner');
  });

  it('switches household and clears selected budget state', async () => {
    component.selectedBudgetId.set('b_old');
    await component.switchHousehold('hh_shared');
    await fixture.whenStable();

    expect(mockHouseholdService.setActiveHousehold).toHaveBeenCalledWith('hh_shared');
    expect(component.selectedBudgetId()).toBeNull();
  });

  it('renders shared role label when active household belongs to another owner', () => {
    expect(component.getHouseholdRoleLabel(sharedHousehold)).toBe('Shared by Maria (Co-Owner)');
  });

  it('still loads budgets when notification feed fails', async () => {
    const budgetSpy = vi.spyOn(mockBudgetService, 'listBudgets').mockReturnValue(
      of({ items: [{ id: 'b1' } as never], nextCursor: undefined })
    );
    const notifSpy = vi.spyOn(mockNotificationService, 'getFeed').mockReturnValue(
      throwError(() => new Error('Feed unavailable'))
    );

    await component.loadAll();
    await fixture.whenStable();

    expect(component.budgets().length).toBe(1);
    budgetSpy.mockRestore();
    notifSpy.mockRestore();
  });
});
