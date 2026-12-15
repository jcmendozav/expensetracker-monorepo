import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import type { HarnessLoader } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AppComponent } from './app.component';
import { AuthService } from './core/services/auth.service';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let component: AppComponent;
  let loader: HarnessLoader;
  let router: Router;
  let userSignal: ReturnType<typeof signal<{ uid: string; email: string; displayName: string; photoURL: string } | null>>;
  let mockAuthService: {
    user: ReturnType<typeof signal<{ uid: string; email: string; displayName: string; photoURL: string } | null>>;
    logout: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1200 });

    userSignal = signal<{ uid: string; email: string; displayName: string; photoURL: string } | null>({
      uid: 'user-1',
      email: 'owner@example.com',
      displayName: 'Test Owner',
      photoURL: '',
    });

    mockAuthService = {
      user: userSignal,
      logout: vi.fn().mockReturnValue(of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('creates the app shell and detects desktop viewport initially', () => {
    expect(component).toBeTruthy();
    expect(component.isMobile()).toBe(false);
  });

  it('updates isMobile signal when window resizes below breakpoint', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 600 });
    window.dispatchEvent(new Event('resize'));
    await fixture.whenStable();

    expect(component.isMobile()).toBe(true);
  });

  it('renders the signed-in user name and signs out to /login', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Test Owner');

    const signOutButton = await loader.getHarness(
      MatButtonHarness.with({ text: /Sign Out/ }),
    );
    await signOutButton.click();
    await fixture.whenStable();

    expect(mockAuthService.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
