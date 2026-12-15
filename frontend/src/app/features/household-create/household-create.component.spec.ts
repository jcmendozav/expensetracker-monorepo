import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { HouseholdCreateComponent } from './household-create.component';
import { HouseholdService } from '../../core/services/household.service';
import { createMockHousehold } from '../../testing/factories';

describe('HouseholdCreateComponent', () => {
  let component: HouseholdCreateComponent;
  let fixture: ComponentFixture<HouseholdCreateComponent>;
  let loader: HarnessLoader;
  let mockHouseholdService: { createHousehold: Mock };
  let router: Router;

  beforeEach(async () => {
    mockHouseholdService = { createHousehold: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [HouseholdCreateComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: HouseholdService, useValue: mockHouseholdService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate');

    fixture = TestBed.createComponent(HouseholdCreateComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('creates with default values', () => {
    expect(component).toBeTruthy();
    expect(component.householdModel().name).toBe('Mendoza Family');
    expect(component.selectedCurrencies()).toContain('PEN');
    expect(component.selectedCurrencies()).toContain('USD');
  });

  it('creates household and navigates to dashboard on submit', async () => {
    mockHouseholdService.createHousehold.mockReturnValue(
      of(
        createMockHousehold({
          id: 'hh-1',
          name: 'Mendoza Family',
          baseCurrencies: ['PEN', 'USD'],
        }),
      ),
    );

    const createBtn = await loader.getHarness(
      MatButtonHarness.with({ text: 'Create household' }),
    );
    await createBtn.click();
    await fixture.whenStable();

    expect(mockHouseholdService.createHousehold).toHaveBeenCalledWith({
      name: 'Mendoza Family',
      baseCurrencies: ['PEN', 'USD'],
      partnerEmail: undefined,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
