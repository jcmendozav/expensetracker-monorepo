import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let loader: HarnessLoader;
  let mockAuthService: {
    user: ReturnType<typeof signal<null>>;
    login: ReturnType<typeof vi.fn>;
    loginWithGoogle: ReturnType<typeof vi.fn>;
    getRedirectResult: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockAuthService = {
      user: signal(null),
      login: vi.fn().mockReturnValue(of({})),
      loginWithGoogle: vi.fn().mockReturnValue(of({})),
      getRedirectResult: vi.fn().mockResolvedValue(null),
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('creates the sign-in component', () => {
    expect(component).toBeTruthy();
  });

  it('signs in with email and password through Material inputs', async () => {
    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('user@example.com');
    await inputs[1].setValue('secret-pass');

    const signInBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Sign In' }));
    await signInBtn.click();
    await fixture.whenStable();

    expect(mockAuthService.login).toHaveBeenCalledWith('user@example.com', 'secret-pass');
  });

  it('signs in with Google when Google button is selected', async () => {
    const googleBtn = await loader.getHarness(
      MatButtonHarness.with({ text: /Sign in with Google/ }),
    );
    await googleBtn.click();
    await fixture.whenStable();

    expect(mockAuthService.loginWithGoogle).toHaveBeenCalled();
  });

  it('shows an error card when email sign-in fails', async () => {
    mockAuthService.login.mockReturnValue(throwError(() => new Error('Invalid credentials')));

    const inputs = await loader.getAllHarnesses(MatInputHarness);
    await inputs[0].setValue('user@example.com');
    await inputs[1].setValue('wrong');

    const signInBtn = await loader.getHarness(MatButtonHarness.with({ text: 'Sign In' }));
    await signInBtn.click();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Invalid credentials');
  });
});
