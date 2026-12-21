import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { HouseholdCreateDialogComponent } from './household-create-dialog.component';
import { HouseholdService } from '../../core/services/household.service';
import { createMockHousehold } from '../../testing/factories';

describe('HouseholdCreateDialogComponent', () => {
  let fixture: ComponentFixture<HouseholdCreateDialogComponent>;
  let loader: HarnessLoader;
  let mockDialogRef: { close: ReturnType<typeof vi.fn> };
  let mockHouseholdService: { createHousehold: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockDialogRef = { close: vi.fn() };
    mockHouseholdService = {
      createHousehold: vi.fn().mockReturnValue(of(createMockHousehold())),
    };

    await TestBed.configureTestingModule({
      imports: [HouseholdCreateDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: HouseholdService, useValue: mockHouseholdService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HouseholdCreateDialogComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('creates a household with selected currencies and optional partner email', async () => {
    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('Family Home');
    await inputs[1].setValue('partner@example.com');

    const eurCheckbox = await loader.getHarness(
      MatCheckboxHarness.with({ label: 'EUR (Euro)' }),
    );
    await eurCheckbox.check();

    const createBtn = await loader.getHarness(
      MatButtonHarness.with({ text: 'Create household' }),
    );
    await createBtn.click();
    await fixture.whenStable();

    expect(mockHouseholdService.createHousehold).toHaveBeenCalledWith({
      name: 'Family Home',
      baseCurrencies: ['PEN', 'USD', 'EUR'],
      partnerEmail: 'partner@example.com',
    });
    expect(mockDialogRef.close).toHaveBeenCalledWith(createMockHousehold());
  });

  it('disables submission when all currencies are unchecked', async () => {
    const penCheckbox = await loader.getHarness(
      MatCheckboxHarness.with({ label: 'PEN (Peruvian Sol)' }),
    );
    const usdCheckbox = await loader.getHarness(
      MatCheckboxHarness.with({ label: 'USD (US Dollar)' }),
    );
    await penCheckbox.uncheck();
    await usdCheckbox.uncheck();

    const createBtn = await loader.getHarness(
      MatButtonHarness.with({ text: 'Create household' }),
    );
    expect(await createBtn.isDisabled()).toBe(true);
  });

  it('displays an error banner when createHousehold fails', async () => {
    mockHouseholdService.createHousehold.mockReturnValue(
      throwError(() => new HttpErrorResponse({ error: { message: 'Household limit reached' }, status: 400 })),
    );

    const createBtn = await loader.getHarness(
      MatButtonHarness.with({ text: 'Create household' }),
    );
    await createBtn.click();
    await fixture.whenStable();

    const banner = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(banner?.textContent).toContain('Household limit reached');
    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });
});
