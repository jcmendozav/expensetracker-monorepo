import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { form, FormField, required, email } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIcon } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-login',
  imports: [
    MatDividerModule,
    FormField,
    MatIcon,
    MatButtonModule,
    MatInputModule,
    MatCardModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly credentialsModel = signal({
    email: '',
    password: '',
  });
  readonly credentialsForm = form(this.credentialsModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    email(schemaPath.email, { message: 'Enter a valid email address' });
    required(schemaPath.password, { message: 'Password is required' });
  });
  readonly errorMessage = signal('');
  readonly isLoading = signal(true);

  constructor() {
    effect(() => {
      if (this.authService.user()) {
        this.router.navigate(['/dashboard']);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  ngOnInit(): void {
    this.authService.getRedirectResult().catch((error: unknown) => {
      this.errorMessage.set(error instanceof Error ? error.message : 'Sign-in redirect failed.');
    });
  }

  async onLogin() {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const { email: userEmail, password } = this.credentialsModel();
      await firstValueFrom(this.authService.login(userEmail, password));
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Sign-in failed. Please try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async onGoogleLogin() {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await this.authService.loginWithGoogle();
    } catch (_error: unknown) {
      this.errorMessage.set('Google Sign-In failed. Please try again.');
    } finally {
      this.isLoading.set(false);
    }
  }
}