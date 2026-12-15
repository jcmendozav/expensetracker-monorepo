import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { HouseholdSettingsComponent } from './household-settings.component';
import { HouseholdService } from '../../core/services/household.service';
import { AuthService } from '../../core/services/auth.service';
import { createMockHousehold } from '../../testing/factories';

describe('HouseholdSettingsComponent', () => {
  let component: HouseholdSettingsComponent;
  let fixture: ComponentFixture<HouseholdSettingsComponent>;
  let loader: HarnessLoader;
  let mockHouseholdService: {
    getCurrentHousehold: Mock;
    getHouseholdInvitations: Mock;
    updateHousehold: Mock;
    inviteCoOwner: Mock;
    cancelInvitation: Mock;
    archiveHousehold: Mock;
  };
  let mockAuthService: { user: () => { uid: string; email: string } | null };

  const mockHousehold = createMockHousehold({
    id: 'hh-1',
    name: 'Mendoza Family',
    baseCurrencies: ['PEN', 'USD'],
    ownerId: 'user-1',
    members: {
      'user-1': {
        userId: 'user-1',
        role: 'PRIMARY_OWNER',
        displayName: 'Carlos',
        email: 'carlos@example.com',
        status: 'ACTIVE',
      },
    },
  });

  beforeEach(async () => {
    mockHouseholdService = {
      getCurrentHousehold: vi.fn(),
      getHouseholdInvitations: vi.fn(),
      updateHousehold: vi.fn(),
      inviteCoOwner: vi.fn(),
      cancelInvitation: vi.fn(),
      archiveHousehold: vi.fn(),
    };
    mockAuthService = {
      user: signal({ uid: 'user-1', email: 'carlos@example.com' }),
    };

    mockHouseholdService.getCurrentHousehold.mockReturnValue(of(mockHousehold));
    mockHouseholdService.getHouseholdInvitations.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [HouseholdSettingsComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: HouseholdService, useValue: mockHouseholdService },
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HouseholdSettingsComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('loads household and sets form controls', () => {
    expect(component).toBeTruthy();
    expect(component.settingsModel().name).toBe('Mendoza Family');
    expect(component.isPrimaryOwner()).toBe(true);
    expect(component.memberList().length).toBe(1);
  });

  it('updates household through Material input and Save changes button', async () => {
    const updatedHh = createMockHousehold({ ...mockHousehold, name: 'New Family Name' });
    mockHouseholdService.updateHousehold.mockReturnValue(of(updatedHh));

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('New Family Name');

    const saveBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Save changes' }));
    expect(await saveBtn.isDisabled()).toBe(false);
    await saveBtn.click();
    await fixture.whenStable();

    expect(mockHouseholdService.updateHousehold).toHaveBeenCalledWith('hh-1', {
      name: 'New Family Name',
      baseCurrencies: ['PEN', 'USD'],
    });
    expect(component.successMessage()).toBe('Settings saved successfully.');
  });
});
