import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { TransactionEditSheetComponent } from './transaction-edit-sheet.component';
import { BudgetService } from '../../core/services/budget.service';
import { createMockTransaction } from '../../testing/factories';

describe('TransactionEditSheetComponent', () => {
  let component: TransactionEditSheetComponent;
  let fixture: ComponentFixture<TransactionEditSheetComponent>;
  let loader: HarnessLoader;
  let mockBudgetService: { updateTransactionMetadata: Mock; voidTransaction: Mock };
  let mockBottomSheetRef: { dismiss: Mock };

  const mockTransaction = createMockTransaction({
    id: 'tx-1',
    budgetId: 'bdg-1',
    householdId: 'hh-1',
    amountCents: 2500,
    balanceAfterCents: 75000,
    category: 'Plumbing',
    note: 'Pipe fittings',
    createdByName: 'Carlos',
  });

  beforeEach(async () => {
    mockBudgetService = {
      updateTransactionMetadata: vi.fn(),
      voidTransaction: vi.fn(),
    };
    mockBottomSheetRef = { dismiss: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [TransactionEditSheetComponent],
      providers: [
        provideNoopAnimations(),
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: MatBottomSheetRef, useValue: mockBottomSheetRef },
        {
          provide: MAT_BOTTOM_SHEET_DATA,
          useValue: {
            transaction: mockTransaction,
            budgetId: 'bdg-1',
            currency: 'PEN',
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionEditSheetComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('initializes with transaction data', () => {
    expect(component).toBeTruthy();
    expect(component.editModel().category).toBe('Plumbing');
    expect(component.editModel().note).toBe('Pipe fittings');
  });

  it('saves metadata through Material inputs and dismisses', async () => {
    mockBudgetService.updateTransactionMetadata.mockReturnValue(of(mockTransaction));

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Hardware');
    await inputs[1].setValue('Tools');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save Changes' }));
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.updateTransactionMetadata).toHaveBeenCalledWith('bdg-1', 'tx-1', {
      category: 'Hardware',
      note: 'Tools',
    });
    expect(mockBottomSheetRef.dismiss).toHaveBeenCalledWith({ updated: true });
  });

  it('voids transaction when confirmed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockBudgetService.voidTransaction.mockReturnValue(
      of(createMockTransaction({ ...mockTransaction, status: 'VOIDED' })),
    );

    const voidBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Void & Refund' }));
    await voidBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.voidTransaction).toHaveBeenCalledWith('bdg-1', 'tx-1');
    expect(mockBottomSheetRef.dismiss).toHaveBeenCalledWith({ voided: true });
  });

  it('does not void transaction when window.confirm is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    const voidBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Void & Refund' }));
    await voidBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.voidTransaction).not.toHaveBeenCalled();
  });
});
