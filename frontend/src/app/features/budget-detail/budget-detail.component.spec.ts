import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { BudgetDetailComponent } from './budget-detail.component';
import { BudgetService } from '../../core/services/budget.service';
import { createMockBudget, createMockTransaction } from '../../testing/factories';

describe('BudgetDetailComponent', () => {
  let component: BudgetDetailComponent;
  let fixture: ComponentFixture<BudgetDetailComponent>;
  let mockBudgetService: { getBudget: Mock; listTransactions: Mock };
  let mockBottomSheet: { open: Mock };

  const mockBudget = createMockBudget({
    id: 'bdg-1',
    householdId: 'hh-1',
    title: 'Groceries',
    currency: 'PEN',
    initialAmountCents: 100000,
    currentBalanceCents: 75000,
  });

  const mockTx = createMockTransaction({
    id: 'tx-1',
    budgetId: 'bdg-1',
    householdId: 'hh-1',
    amountCents: 2500,
    balanceAfterCents: 75000,
    category: 'Market',
    createdByName: 'User',
  });

  beforeEach(async () => {
    mockBudgetService = {
      getBudget: vi.fn(),
      listTransactions: vi.fn(),
    };
    mockBottomSheet = { open: vi.fn() };

    mockBudgetService.getBudget.mockReturnValue(of(mockBudget));
    mockBudgetService.listTransactions.mockReturnValue(of([mockTx]));

    await TestBed.configureTestingModule({
      imports: [BudgetDetailComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: MatBottomSheet, useValue: mockBottomSheet },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? 'bdg-1' : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetDetailComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('loads budget and transactions on init', () => {
    expect(component).toBeTruthy();
    expect(component.budget()?.id).toBe('bdg-1');
    expect(component.transactions().length).toBe(1);
    expect(component.progressPercentage()).toBe(75);
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Groceries');
    expect(compiled.textContent).toContain('Market');
  });
});
