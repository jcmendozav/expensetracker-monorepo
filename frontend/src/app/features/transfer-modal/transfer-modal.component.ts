import { Component, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { form, FormField, required, min } from '@angular/forms/signals';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import type { Budget } from '../../core/models/budget.model';
import { BudgetService } from '../../core/services/budget.service';
import type { TransferRequest } from '../../core/models/ledger.model';

export interface TransferModalData {
  budgets: Budget[];
  defaultSourceBudgetId?: string;
}

@Component({
  selector: 'app-transfer-modal',
  imports: [
    FormField,
    DecimalPipe,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule
  ],
  template: `
    <h2 mat-dialog-title>Transfer Funds</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="full-width">
        <mat-label>Source budget</mat-label>
        <mat-select
          [formField]="transferForm.sourceBudgetId"
          (selectionChange)="onBudgetChange()">
          @for (b of data.budgets; track b.id) {
            <mat-option [value]="b.id">
              {{ b.title }} ({{ b.currency }} {{ b.currentBalanceCents / 100 | number:'1.2-2' }} available)
            </mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="full-width">
        <mat-label>Destination budget</mat-label>
        <mat-select
          [formField]="transferForm.targetBudgetId"
          (selectionChange)="onBudgetChange()">
          @for (b of destinationCandidates(); track b.id) {
            <mat-option [value]="b.id">
              {{ b.title }} ({{ b.currency }} {{ b.currentBalanceCents / 100 | number:'1.2-2' }})
            </mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="full-width">
        <mat-label>Transfer amount</mat-label>
        <input
          matInput
          type="number"
          step="0.01"
          inputmode="decimal"
          [formField]="transferForm.sourceAmount"
          placeholder="0.00" />
        <span matTextPrefix>{{ sourceCurrency() }}&nbsp;</span>
      </mat-form-field>

      @if (isCrossCurrency()) {
        <div class="fx-section">
          <mat-form-field appearance="outline" class="fx-rate-field">
            <mat-label>Exchange rate (1 {{ sourceCurrency() }} = ? {{ targetCurrency() }})</mat-label>
            <input
              matInput
              type="number"
              step="0.0001"
              inputmode="decimal"
              [formField]="transferForm.exchangeRate"
              placeholder="e.g. 3.75" />
          </mat-form-field>

          <div class="calculated-preview">
            Target receives:
            <strong>{{ targetCurrency() }} {{ estimatedTargetAmount() | number:'1.2-2' }}</strong>
          </div>
        </div>
      }

      <mat-form-field appearance="outline" class="full-width">
        <mat-label>Note (optional)</mat-label>
        <input matInput [formField]="transferForm.note" placeholder="Reason for transfer" />
      </mat-form-field>

      @if (errorMessage()) {
        <div class="error-banner" role="alert">{{ errorMessage() }}</div>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancel()">Cancel</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="isSubmitting() || !isValid()"
        (click)="submit()">
        {{ isSubmitting() ? 'Transferring...' : 'Confirm transfer' }}
      </button>
    </mat-dialog-actions>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .full-width {
      width: 100%;
      margin-bottom: 8px;
    }
    .fx-section {
      background: #f7f9fc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
    }
    .fx-rate-field {
      width: 100%;
      margin-bottom: 4px;
    }
    .calculated-preview {
      font-size: 0.95rem;
      color: #1e293b;
      margin-top: 4px;
    }
    .error-banner {
      color: #b00020;
      font-size: 0.85rem;
      margin-top: 8px;
    }
  `]
})
export class TransferModalComponent {
  readonly dialogRef = inject(MatDialogRef<TransferModalComponent>);
  readonly data: TransferModalData = inject(MAT_DIALOG_DATA);
  private readonly budgetService = inject(BudgetService);

  readonly transferModel = signal({
    sourceBudgetId: '',
    targetBudgetId: '',
    sourceAmount: 0,
    exchangeRate: 0,
    note: '',
  });
  readonly transferForm = form(this.transferModel, (schemaPath) => {
    required(schemaPath.sourceBudgetId);
    required(schemaPath.targetBudgetId);
    min(schemaPath.sourceAmount, 0.01, { message: 'Amount must be greater than zero' });
    min(schemaPath.exchangeRate, 0.0001, {
      when: () => this.isCrossCurrency(),
    });
  });

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    let initialSourceId = '';
    if (this.data?.defaultSourceBudgetId) {
      initialSourceId = this.data.defaultSourceBudgetId;
    } else if (this.data?.budgets && this.data.budgets.length > 0) {
      initialSourceId = this.data.budgets[0].id;
    }

    const destinations = (this.data?.budgets ?? []).filter((b) => b.id !== initialSourceId);
    const initialTargetId = destinations.length > 0 ? destinations[0].id : '';

    this.transferModel.update((current) => ({
      ...current,
      sourceBudgetId: initialSourceId,
      targetBudgetId: initialTargetId,
    }));
    this.updateDefaultFx();
  }

  readonly destinationCandidates = computed((): Budget[] => {
    if (!this.data?.budgets) return [];
    const sourceId = this.transferModel().sourceBudgetId;
    return this.data.budgets.filter((b) => b.id !== sourceId);
  });

  onBudgetChange(): void {
    const { sourceBudgetId, targetBudgetId } = this.transferModel();
    if (sourceBudgetId === targetBudgetId) {
      const candidates = this.destinationCandidates();
      this.transferModel.update((current) => ({
        ...current,
        targetBudgetId: candidates.length > 0 ? candidates[0].id : '',
      }));
    }
    this.updateDefaultFx();
  }

  readonly sourceCurrency = computed((): string => {
    const sourceId = this.transferModel().sourceBudgetId;
    const b = this.data?.budgets?.find((item) => item.id === sourceId);
    return b ? b.currency : '';
  });

  readonly targetCurrency = computed((): string => {
    const targetId = this.transferModel().targetBudgetId;
    const b = this.data?.budgets?.find((item) => item.id === targetId);
    return b ? b.currency : '';
  });

  readonly isCrossCurrency = computed((): boolean => {
    const s = this.sourceCurrency();
    const t = this.targetCurrency();
    return s !== '' && t !== '' && s !== t;
  });

  private updateDefaultFx(): void {
    if (this.isCrossCurrency()) {
      if (this.transferModel().exchangeRate <= 0) {
        this.transferModel.update((current) => ({ ...current, exchangeRate: 1.0 }));
      }
    } else {
      this.transferModel.update((current) => ({ ...current, exchangeRate: 0 }));
    }
  }

  readonly estimatedTargetAmount = computed((): number => {
    const { sourceAmount, exchangeRate } = this.transferModel();
    if (sourceAmount <= 0) return 0;
    if (!this.isCrossCurrency()) return sourceAmount;
    const rate = exchangeRate > 0 ? exchangeRate : 1.0;
    return Math.round(sourceAmount * rate * 100) / 100;
  });

  isValid(): boolean {
    const { sourceBudgetId, targetBudgetId, sourceAmount, exchangeRate } = this.transferModel();
    if (!sourceBudgetId || !targetBudgetId) return false;
    if (sourceBudgetId === targetBudgetId) return false;
    if (sourceAmount <= 0) return false;
    if (this.isCrossCurrency() && exchangeRate <= 0) return false;
    return true;
  }

  cancel(): void {
    this.dialogRef.close(null);
  }

  submit(): void {
    if (!this.isValid()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { sourceBudgetId, targetBudgetId, sourceAmount, exchangeRate, note } = this.transferModel();
    const request: TransferRequest = {
      sourceBudgetId,
      targetBudgetId,
      sourceAmountCents: Math.round(sourceAmount * 100),
      exchangeRate: this.isCrossCurrency() ? exchangeRate : undefined,
      note: note.trim() ? note.trim() : undefined
    };

    this.budgetService.transferFunds(request).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.dialogRef.close(res);
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        if (err instanceof HttpErrorResponse) {
          this.errorMessage.set(err.error?.message ?? err.message ?? 'Transfer failed.');
        } else {
          this.errorMessage.set('Transfer failed. Please check funds.');
        }
      }
    });
  }
}
