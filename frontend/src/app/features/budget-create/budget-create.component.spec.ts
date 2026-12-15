import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { BudgetCreateComponent } from './budget-create.component';
import { BudgetService } from '../../core/services/budget.service';
import { HouseholdService } from '../../core/services/household.service';
import { createMockBudget, createMockHousehold } from '../../testing/factories';

describe('BudgetCreateComponent', () => {
  let component: BudgetCreateComponent;
  let fixture: ComponentFixture<BudgetCreateComponent>;
  let loader: HarnessLoader;
  let mockBudgetService: { createBudget: Mock };
  let mockHouseholdService: { getCurrentHousehold: Mock };
  let router: Router;

  const mockHh = createMockHousehold({
    id: 'hh-1',
    name: 'Mendoza Family',
    baseCurrencies: ['PEN', 'USD'],
  });

  beforeEach(async () => {
    mockBudgetService = { createBudget: vi.fn() };
    mockHouseholdService = { getCurrentHousehold: vi.fn() };

    mockHouseholdService.getCurrentHousehold.mockReturnValue(of(mockHh));

    await TestBed.configureTestingModule({
      imports: [BudgetCreateComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: HouseholdService, useValue: mockHouseholdService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate');

    fixture = TestBed.createComponent(BudgetCreateComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('loads household and sets available currencies', () => {
    expect(component).toBeTruthy();
    expect(component.householdId()).toBe('hh-1');
    expect(component.availableCurrencies()).toEqual(['PEN', 'USD']);
    expect(component.budgetModel().currency).toBe('PEN');
  });

  it('creates budget with integer minor units via Material inputs and navigates to dashboard', async () => {
    mockBudgetService.createBudget.mockReturnValue(
      of(
        createMockBudget({
          id: 'bdg-1',
          householdId: 'hh-1',
          title: 'Groceries',
          currency: 'PEN',
          initialAmountCents: 50000,
          currentBalanceCents: 50000,
        }),
      ),
    );

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Groceries');
    await inputs[1].setValue('500');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save budget' }));
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.createBudget).toHaveBeenCalledWith({
      householdId: 'hh-1',
      title: 'Groceries',
      initialAmountCents: 50000,
      currency: 'PEN',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
