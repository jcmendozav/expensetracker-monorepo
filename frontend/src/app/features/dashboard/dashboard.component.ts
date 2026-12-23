import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatBottomSheet, MatBottomSheetModule } from '@angular/material/bottom-sheet';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { HouseholdService } from '../../core/services/household.service';
import { BudgetService } from '../../core/services/budget.service';
import { NotificationService } from '../../core/services/notification.service';
import type { Household, HouseholdInvitation } from '../../core/models/household.model';
import type { Budget, LiquiditySummary } from '../../core/models/budget.model';
import type { LedgerTransaction } from '../../core/models/ledger.model';
import type { AppNotification } from '../../core/models/notification.model';
import { ExpenseEntrySheetComponent } from '../expense-entry-sheet/expense-entry-sheet.component';
import { TransferModalComponent } from '../transfer-modal/transfer-modal.component';
import { BudgetCreateDialogComponent } from '../budget-dialog/budget-create-dialog.component';
import { HouseholdCreateDialogComponent } from '../household-dialog/household-create-dialog.component';
import { ActivityDrawerComponent } from '../activity-drawer/activity-drawer.component';
import { TransactionEditSheetComponent } from '../transaction-edit-sheet/transaction-edit-sheet.component';

@Component({
  selector: 'app-dashboard',
  imports: [
    DecimalPipe,
    DatePipe,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatProgressBarModule,
    MatChipsModule,
    MatDialogModule,
    MatBottomSheetModule,
    MatBadgeModule,
    MatMenuModule,
    MatDividerModule,
    ActivityDrawerComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly householdService = inject(HouseholdService);
  private readonly budgetService = inject(BudgetService);
  private readonly notificationService = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);

  readonly household = signal<Household | null>(null);
  readonly households = signal<Household[]>([]);
  readonly budgets = signal<Budget[]>([]);
  readonly summary = signal<LiquiditySummary | null>(null);
  readonly pendingInvitations = signal<HouseholdInvitation[]>([]);
  readonly notifications = signal<AppNotification[]>([]);
  readonly selectedBudgetId = signal<string | null>(null);
  readonly selectedBudgetLedger = signal<LedgerTransaction[]>([]);

  readonly isLoading = signal(true);
  readonly isActivityDrawerOpen = signal(false);

  readonly unreadCount = computed(() => this.notifications().filter(n => !n.isRead).length);
  readonly selectedBudget = computed(() => this.budgets().find(b => b.id === this.selectedBudgetId()) ?? null);
  readonly ownedHouseholds = computed(() => {
    const uid = this.authService.user()?.uid;
    if (!uid) return [];
    return this.households().filter(h => h.ownerId === uid);
  });
  readonly sharedHouseholds = computed(() => {
    const uid = this.authService.user()?.uid;
    if (!uid) return [];
    return this.households().filter(h => h.ownerId !== uid);
  });
  readonly activeHouseholdRoleLabel = computed(() => {
    const hh = this.household();
    if (!hh) return '';
    return this.getHouseholdRoleLabel(hh);
  });
  readonly currenciesList = computed(() => {
    const s = this.summary();
    return s ? Object.keys(s.balancesByCurrency) : [];
  });

  ngOnInit(): void {
    this.loadAll();
  }

  async loadAll(): Promise<void> {
    this.isLoading.set(true);

    try {
      // 1. Check for pending invitations (server extracts user from token)
      const invites = await firstValueFrom(this.householdService.getPendingInvitations());
      this.pendingInvitations.set(invites);

      // 2. Fetch all households and current active household
      let hh: Household | null = null;
      try {
        const [allHouseholds, currentHh] = await Promise.all([
          firstValueFrom(this.householdService.listHouseholds()),
          firstValueFrom(this.householdService.getCurrentHousehold())
        ]);
        this.households.set(allHouseholds);
        hh = currentHh;
        this.household.set(hh);
      } catch (err: unknown) {
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.households.set([]);
          this.household.set(null);
        } else {
          console.error('Error fetching household', err);
        }
      }

      // 3. If household exists, fetch budgets & liquidity independently so feed failure never hides budgets
      if (hh) {
        const [budgetsResult, summaryResult, notifsResult] = await Promise.allSettled([
          firstValueFrom(this.budgetService.listBudgets(hh.id)),
          firstValueFrom(this.budgetService.getSummary(hh.id)),
          firstValueFrom(this.notificationService.getFeed(20))
        ]);

        if (budgetsResult.status === 'fulfilled') {
          this.budgets.set(budgetsResult.value.items);
          if (this.selectedBudgetId() && budgetsResult.value.items.some(b => b.id === this.selectedBudgetId())) {
            this.loadLedger(this.selectedBudgetId()!);
          } else if (budgetsResult.value.items.length > 0) {
            this.selectBudget(budgetsResult.value.items[0].id);
          } else {
            this.selectedBudgetId.set(null);
            this.selectedBudgetLedger.set([]);
          }
        } else {
          console.error('Failed to load budgets', budgetsResult.reason);
        }

        if (summaryResult.status === 'fulfilled') {
          this.summary.set(summaryResult.value);
        } else {
          console.error('Failed to load summary', summaryResult.reason);
        }

        if (notifsResult.status === 'fulfilled') {
          this.notifications.set(notifsResult.value.items);
        } else {
          console.error('Failed to load notifications', notifsResult.reason);
        }
      }
    } catch (e: unknown) {
      console.error('Failed to load dashboard data', e);
    } finally {
      this.isLoading.set(false);
    }
  }

  toggleActivityDrawer(): void {
    this.isActivityDrawerOpen.update(v => !v);
  }

  openHouseholdOnboarding(): void {
    const ref = this.dialog.open(HouseholdCreateDialogComponent, { width: '450px' });
    ref.afterClosed().subscribe((res) => {
      if (res) this.loadAll();
    });
  }

  openCreateBudget(): void {
    const hh = this.household();
    if (!hh) return;
    const ref = this.dialog.open(BudgetCreateDialogComponent, {
      width: '450px',
      data: {
        householdId: hh.id,
        availableCurrencies: hh.baseCurrencies.length > 0 ? hh.baseCurrencies : ['PEN', 'USD']
      }
    });
    ref.afterClosed().subscribe((res) => {
      if (res) this.loadAll();
    });
  }

  openExpenseEntry(): void {
    const sheetRef = this.bottomSheet.open(ExpenseEntrySheetComponent, {
      data: {
        budgets: this.budgets(),
        defaultBudgetId: this.selectedBudgetId() ?? undefined
      }
    });
    sheetRef.afterDismissed().subscribe((res) => {
      if (res) this.loadAll();
    });
  }

  openTransfer(): void {
    const dialogRef = this.dialog.open(TransferModalComponent, {
      width: '500px',
      data: {
        budgets: this.budgets(),
        defaultSourceBudgetId: this.selectedBudgetId() ?? undefined
      }
    });
    dialogRef.afterClosed().subscribe((res) => {
      if (res) this.loadAll();
    });
  }

  selectBudget(budgetId: string): void {
    this.selectedBudgetId.set(budgetId);
    this.loadLedger(budgetId);
  }

  async loadLedger(budgetId: string): Promise<void> {
    try {
      const items = await firstValueFrom(this.budgetService.listTransactions(budgetId));
      this.selectedBudgetLedger.set(items);
    } catch (e: unknown) {
      console.error('Failed to load ledger', e);
    }
  }

  openEditSheet(tx: LedgerTransaction): void {
    const budget = this.selectedBudget();
    if (!budget) return;

    const ref = this.bottomSheet.open(TransactionEditSheetComponent, {
      data: {
        transaction: tx,
        budgetId: budget.id,
        currency: budget.currency
      }
    });
    ref.afterDismissed().subscribe((res) => {
      if (res) this.loadAll();
    });
  }

  async voidTransaction(budgetId: string, txId: string): Promise<void> {
    try {
      await firstValueFrom(this.budgetService.voidTransaction(budgetId, txId));
      this.loadAll();
    } catch (e: unknown) {
      console.error('Failed to void transaction', e);
    }
  }

  async switchHousehold(householdId: string): Promise<void> {
    if (this.household()?.id === householdId) return;
    try {
      await firstValueFrom(this.householdService.setActiveHousehold(householdId));
      this.selectedBudgetId.set(null);
      this.selectedBudgetLedger.set([]);
      await this.loadAll();
    } catch (e: unknown) {
      console.error('Failed to switch household', e);
    }
  }

  getHouseholdRoleLabel(hh: Household): string {
    const uid = this.authService.user()?.uid;
    if (uid && hh.ownerId === uid) {
      return 'Owner';
    }
    const ownerName = hh.members?.[hh.ownerId]?.displayName;
    return ownerName ? `Shared by ${ownerName} (Co-Owner)` : 'Shared (Co-Owner)';
  }

  getHouseholdSummaryMeta(hh: Household): string {
    const count = hh.memberIds?.length ?? 1;
    const memberLabel = count === 1 ? '1 member' : `${count} members`;
    const currencies = hh.baseCurrencies?.join(', ') || '';
    const uid = this.authService.user()?.uid;
    const roleText = uid && hh.ownerId === uid
      ? 'Owner'
      : hh.members?.[hh.ownerId]?.displayName
        ? `Shared by ${hh.members[hh.ownerId].displayName}`
        : 'Shared';
    return currencies ? `${roleText} • ${memberLabel} • ${currencies}` : `${roleText} • ${memberLabel}`;
  }

  async acceptInvitation(invId: string): Promise<void> {
    try {
      await firstValueFrom(this.householdService.acceptInvitation(invId));
      this.selectedBudgetId.set(null);
      this.selectedBudgetLedger.set([]);
      this.loadAll();
    } catch (e: unknown) {
      console.error('Failed to accept invite', e);
    }
  }

  async declineInvitation(invId: string): Promise<void> {
    try {
      await firstValueFrom(this.householdService.declineInvitation(invId));
      this.loadAll();
    } catch (e: unknown) {
      console.error('Failed to decline invite', e);
    }
  }

  getBudgetProgress(budget: Budget): number {
    if (!budget.initialAmountCents || budget.initialAmountCents <= 0) return 0;
    const pct = (budget.currentBalanceCents / budget.initialAmountCents) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }

  formatCurrency(cents: number, curr: string): string {
    const major = (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${curr} ${major}`;
  }

  selectedBudgetTitle(): string {
    const b = this.selectedBudget();
    return b ? b.title : '';
  }
}
