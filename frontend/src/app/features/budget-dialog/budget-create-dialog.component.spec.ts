import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import {
  BudgetCreateDialogComponent,
  type BudgetCreateDialogData,
} from './budget-create-dialog.component';
import { BudgetService } from '../../core/services/budget.service';
import { createMockBudget } from '../../testing/factories';

describe('BudgetCreateDialogComponent', () => {
  let fixture: ComponentFixture<BudgetCreateDialogComponent>;
  let loader: HarnessLoader;
  let mockDialogRef: { close: ReturnType<typeof vi.fn> };
  let mockBudgetService: { createBudget: ReturnType<typeof vi.fn> };

  const dialogData: BudgetCreateDialogData = {
    householdId: 'household-1',
    availableCurrencies: ['USD', 'PEN'],
  };

  beforeEach(async () => {
    mockDialogRef = { close: vi.fn() };
    mockBudgetService = {
      createBudget: vi.fn().mockReturnValue(of(createMockBudget())),
    };

    await TestBed.configureTestingModule({
      imports: [BudgetCreateDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: BudgetService, useValue: mockBudgetService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetCreateDialogComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('closes without result when Cancel is selected', async () => {
    const cancelBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Cancel' }));
    await cancelBtn.click();

    expect(mockDialogRef.close).toHaveBeenCalledWith(null);
  });

  it('submits a new budget in integer cents and closes with the created budget', async () => {
    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Groceries');
    await inputs[1].setValue('125.50');

    const currencySelect = await loader.getHarness(MatSelectHarness);
    await currencySelect.open();
    const options = await currencySelect.getOptions({ text: 'PEN' });
    await options[0].click();

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save budget' }));
    expect(await saveBtn.isDisabled()).toBe(false);
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.createBudget).toHaveBeenCalledWith({
      householdId: 'household-1',
      title: 'Groceries',
      initialAmountCents: 12550,
      currency: 'PEN',
    });
    expect(mockDialogRef.close).toHaveBeenCalledWith(createMockBudget());
  });

  it('displays an error banner when createBudget fails', async () => {
    mockBudgetService.createBudget.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { message: 'Duplicate budget title' }, status: 400 })),
    );

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Groceries');
    await inputs[1].setValue('100');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save budget' }));
    await saveBtn.click();
    await fixture.whenStable();

    const banner = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(banner?.textContent).toContain('Duplicate budget title');
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });
});
