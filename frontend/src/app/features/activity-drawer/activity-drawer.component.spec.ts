import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { ActivityDrawerComponent } from './activity-drawer.component';
import { NotificationService } from '../../core/services/notification.service';
import { HouseholdService } from '../../core/services/household.service';
import {
  createMockHousehold,
  createMockHouseholdInvitation,
  createMockNotification,
} from '../../testing/factories';

describe('ActivityDrawerComponent', () => {
  let component: ActivityDrawerComponent;
  let fixture: ComponentFixture<ActivityDrawerComponent>;
  let loader: HarnessLoader;
  let mockNotificationService: { markAsRead: Mock; markAllAsRead: Mock };
  let mockHouseholdService: { acceptInvitation: Mock; declineInvitation: Mock };
  let mockRouter: { navigate: Mock };
  let notification: ReturnType<typeof createMockNotification>;

  beforeEach(async () => {
    notification = createMockNotification({
      id: 'notif-1',
      householdId: 'hh-1',
      recipientId: 'user-1',
      actorId: 'user-2',
      type: 'BUDGET_LOW',
      title: 'Low balance alert',
      message: 'Groceries is low',
      budgetId: 'bdg-1',
      isRead: false,
      createdAt: '2026-01-01T12:00:00Z',
      expiresAt: '2026-04-01T12:00:00Z',
    });

    const invitation = createMockHouseholdInvitation({
      id: 'inv-1',
      householdId: 'hh-1',
      householdName: 'Mendoza Family',
      inviterId: 'user-2',
      inviterName: 'Maria',
      invitedEmail: 'test@example.com',
      createdAt: '2026-01-01T12:00:00Z',
      updatedAt: '2026-01-01T12:00:00Z',
    });

    mockNotificationService = {
      markAsRead: vi.fn(),
      markAllAsRead: vi.fn(),
    };
    mockHouseholdService = {
      acceptInvitation: vi.fn(),
      declineInvitation: vi.fn(),
    };
    mockRouter = {
      navigate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ActivityDrawerComponent],
      providers: [
        provideNoopAnimations(),
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: HouseholdService, useValue: mockHouseholdService },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ActivityDrawerComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.componentRef.setInput('notifications', [notification]);
    fixture.componentRef.setInput('invitations', [invitation]);
    await fixture.whenStable();
  });

  it('creates and renders notifications and invitations', () => {
    expect(component).toBeTruthy();
    expect(component.notifications().length).toBe(1);
    expect(component.invitations().length).toBe(1);
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Groceries is low');
    expect(compiled.textContent).toContain('Mendoza Family');
  });

  it('accepts invitation via button harness and emits refreshed', async () => {
    mockHouseholdService.acceptInvitation.mockReturnValue(
      of(createMockHousehold({ id: 'hh-1', name: 'Mendoza Family', baseCurrencies: ['PEN'] })),
    );
    vi.spyOn(component.refreshed, 'emit');

    const acceptBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Accept' }));
    await acceptBtn.click();
    await fixture.whenStable();

    expect(mockHouseholdService.acceptInvitation).toHaveBeenCalledWith('inv-1');
    expect(component.refreshed.emit).toHaveBeenCalled();
  });

  it('declines invitation via button harness and emits refreshed', async () => {
    mockHouseholdService.declineInvitation.mockReturnValue(
      of({ id: 'inv-1', status: 'DECLINED' }),
    );
    vi.spyOn(component.refreshed, 'emit');

    const declineBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Decline' }));
    await declineBtn.click();
    await fixture.whenStable();

    expect(mockHouseholdService.declineInvitation).toHaveBeenCalledWith('inv-1');
    expect(component.refreshed.emit).toHaveBeenCalled();
  });

  it('marks notification read via button harness and emits refreshed', async () => {
    mockNotificationService.markAsRead.mockReturnValue(of({ id: 'notif-1', isRead: true }));
    vi.spyOn(component.refreshed, 'emit');

    const markReadBtn = await loader.getHarness(MatButtonHarness.with({ text: /Mark read/ }));
    await markReadBtn.click();
    await fixture.whenStable();

    expect(mockNotificationService.markAsRead).toHaveBeenCalledWith('notif-1');
    expect(notification.isRead).toBe(true);
    expect(component.refreshed.emit).toHaveBeenCalled();
  });

  it('marks all notifications as read via button harness', async () => {
    mockNotificationService.markAllAsRead.mockReturnValue(of({ updatedCount: 1 }));
    vi.spyOn(component.refreshed, 'emit');

    const markAllBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Mark all read' }));
    await markAllBtn.click();
    await fixture.whenStable();

    expect(mockNotificationService.markAllAsRead).toHaveBeenCalled();
    expect(component.refreshed.emit).toHaveBeenCalled();
  });

  it('navigates to budget when View budget button is selected', async () => {
    vi.spyOn(component.close, 'emit');

    const viewBudgetBtn = await loader.getHarness(MatButtonHarness.with({ text: /View budget/ }));
    await viewBudgetBtn.click();
    await fixture.whenStable();

    expect(component.close.emit).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/budgets', 'bdg-1']);
  });
});
