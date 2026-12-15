import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of, throwError } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { ExpenseEntrySheetComponent } from './expense-entry-sheet.component';
import { BudgetService } from '../../core/services/budget.service';
import { createMockBudget, createMockTransaction } from '../../testing/factories';

describe('ExpenseEntrySheetComponent', () => {
  let component: ExpenseEntrySheetComponent;
  let fixture: ComponentFixture<ExpenseEntrySheetComponent>;
  let loader: HarnessLoader;
  let mockBudgetService: { logTransaction: Mock };
  let mockBottomSheetRef: { dismiss: Mock };

  const mockBudgets = [
    createMockBudget({
      id: 'bdg-1',
      householdId: 'hh-1',
      title: 'Groceries',
      currency: 'PEN',
      initialAmountCents: 100000,
      currentBalanceCents: 80000,
    }),
  ];

  beforeEach(async () => {
    mockBudgetService = { logTransaction: vi.fn() };
    mockBottomSheetRef = { dismiss: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ExpenseEntrySheetComponent],
      providers: [
        provideNoopAnimations(),
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: MatBottomSheetRef, useValue: mockBottomSheetRef },
        {
          provide: MAT_BOTTOM_SHEET_DATA,
          useValue: {
            budgets: mockBudgets,
            defaultBudgetId: 'bdg-1',
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExpenseEntrySheetComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('creates with initial budget selected', () => {
    expect(component).toBeTruthy();
    expect(component.txModel().selectedBudgetId).toBe('bdg-1');
    expect(component.selectedBudgetCurrency()).toBe('PEN');
  });

  it('submits transaction with integer cents and dismisses sheet', async () => {
    mockBudgetService.logTransaction.mockReturnValue(
      of(
        createMockTransaction({
          id: 'tx-1',
          budgetId: 'bdg-1',
          householdId: 'hh-1',
          amountCents: 2550,
          balanceAfterCents: 77450,
          category: 'Market',
          note: 'Vegetables',
        }),
      ),
    );

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('25.50');
    await inputs[1].setValue('Market');
    await inputs[2].setValue('Vegetables');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Confirm & Save' }));
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.logTransaction).toHaveBeenCalledWith('bdg-1', {
      type: 'SPENDING',
      amountCents: 2550,
      category: 'Market',
      note: 'Vegetables',
    });
    expect(mockBottomSheetRef.dismiss).toHaveBeenCalledWith(true);
  });

  it('displays error banner when transaction fails', async () => {
    mockBudgetService.logTransaction.mockReturnValue(throwError(() => new Error('Server error')));

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('10');
    await inputs[1].setValue('Snacks');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Confirm & Save' }));
    await saveBtn.click();
    await fixture.whenStable();

    const banner = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(banner?.textContent).toContain('Failed to save transaction');
  });
});
