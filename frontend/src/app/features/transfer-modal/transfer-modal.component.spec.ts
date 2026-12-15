import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { type Mock, vi } from 'vitest';
import { TransferModalComponent } from './transfer-modal.component';
import { BudgetService } from '../../core/services/budget.service';
import type { TransferResult } from '../../core/models/ledger.model';
import { createMockBudget, createMockTransaction } from '../../testing/factories';

describe('TransferModalComponent', () => {
  let component: TransferModalComponent;
  let fixture: ComponentFixture<TransferModalComponent>;
  let loader: HarnessLoader;
  let mockBudgetService: { transferFunds: Mock };
  let mockDialogRef: { close: Mock };

  const mockBudgets = [
    createMockBudget({
      id: 'bdg-1',
      householdId: 'hh-1',
      title: 'Groceries',
      currency: 'PEN',
      initialAmountCents: 100000,
      currentBalanceCents: 80000,
    }),
    createMockBudget({
      id: 'bdg-2',
      householdId: 'hh-1',
      title: 'Savings',
      currency: 'USD',
      initialAmountCents: 50000,
      currentBalanceCents: 50000,
    }),
  ];

  beforeEach(async () => {
    mockBudgetService = { transferFunds: vi.fn() };
    mockDialogRef = { close: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [TransferModalComponent],
      providers: [
        provideNoopAnimations(),
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: MatDialogRef, useValue: mockDialogRef },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            budgets: mockBudgets,
            defaultSourceBudgetId: 'bdg-1',
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransferModalComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('initializes with source and target budgets', () => {
    expect(component).toBeTruthy();
    expect(component.transferModel().sourceBudgetId).toBe('bdg-1');
    expect(component.transferModel().targetBudgetId).toBe('bdg-2');
    expect(component.isCrossCurrency()).toBe(true);
  });

  it('submits transfer with integer minor units and closes dialog on success', async () => {
    const mockTx = createMockTransaction({
      id: 'tx-100',
      householdId: 'hh-1',
      budgetId: 'bdg-1',
      type: 'TRANSFER_OUT',
      amountCents: 5000,
      balanceAfterCents: 75000,
      category: 'Transfer',
    });

    const mockResult: TransferResult = {
      transferGroupId: 'tg-100',
      sourceTransaction: mockTx,
      targetTransaction: createMockTransaction({ ...mockTx, id: 'tx-101', budgetId: 'bdg-2', type: 'TRANSFER_IN' }),
      sourceRemainingBalanceCents: 75000,
      targetRemainingBalanceCents: 51333,
    };

    mockBudgetService.transferFunds.mockReturnValue(of(mockResult));

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('50');
    await inputs[1].setValue('0.2666');
    await inputs[2].setValue('Moving to USD savings');

    const submitBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Confirm transfer' }));
    await submitBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.transferFunds).toHaveBeenCalledWith({
      sourceBudgetId: 'bdg-1',
      targetBudgetId: 'bdg-2',
      sourceAmountCents: 5000,
      exchangeRate: 0.2666,
      note: 'Moving to USD savings',
    });
    expect(mockDialogRef.close).toHaveBeenCalledWith(mockResult);
  });

  it('shows error banner when transfer fails with insufficient funds', async () => {
    mockBudgetService.transferFunds.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { message: 'Insufficient funds' }, status: 400 })),
    );

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('5000');

    const submitBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Confirm transfer' }));
    await submitBtn.click();
    await fixture.whenStable();

    expect(component.errorMessage()).toBe('Insufficient funds');
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });
});
