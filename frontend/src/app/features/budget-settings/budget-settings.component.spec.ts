import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { BudgetSettingsComponent } from './budget-settings.component';
import { BudgetService } from '../../core/services/budget.service';
import { createMockBudget } from '../../testing/factories';

describe('BudgetSettingsComponent', () => {
  let component: BudgetSettingsComponent;
  let fixture: ComponentFixture<BudgetSettingsComponent>;
  let loader: HarnessLoader;
  let mockBudgetService: { getBudget: Mock; updateBudget: Mock; archiveBudget: Mock };
  let router: Router;

  const mockBudget = createMockBudget({
    id: 'bdg-1',
    householdId: 'hh-1',
    title: 'Groceries',
    currency: 'PEN',
    initialAmountCents: 100000,
    currentBalanceCents: 80000,
  });

  beforeEach(async () => {
    mockBudgetService = {
      getBudget: vi.fn(),
      updateBudget: vi.fn(),
      archiveBudget: vi.fn(),
    };
    mockBudgetService.getBudget.mockReturnValue(of(mockBudget));

    await TestBed.configureTestingModule({
      imports: [BudgetSettingsComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: BudgetService, useValue: mockBudgetService },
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

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate');

    fixture = TestBed.createComponent(BudgetSettingsComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('loads budget and initializes fields', () => {
    expect(component).toBeTruthy();
    expect(component.settingsModel().title).toBe('Groceries');
    expect(component.settingsModel().amount).toBe(1000);
  });

  it('updates budget with integer cents through Material inputs and navigates', async () => {
    mockBudgetService.updateBudget.mockReturnValue(
      of(
        createMockBudget({
          ...mockBudget,
          title: 'Updated Groceries',
          initialAmountCents: 120000,
        }),
      ),
    );

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Updated Groceries');
    await inputs[1].setValue('1200');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save changes' }));
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.updateBudget).toHaveBeenCalledWith('bdg-1', {
      title: 'Updated Groceries',
      initialAmountCents: 120000,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/budgets', 'bdg-1']);
  });

  it('archives budget and navigates to dashboard', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockBudgetService.archiveBudget.mockReturnValue(
      of(createMockBudget({ ...mockBudget, status: 'ARCHIVED' })),
    );

    const archiveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Archive budget' }));
    await archiveBtn.click();
    await fixture.whenStable();

    expect(mockBudgetService.archiveBudget).toHaveBeenCalledWith('bdg-1');
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
