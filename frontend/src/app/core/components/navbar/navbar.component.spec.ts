import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { NavbarComponent } from './navbar.component';
import { AuthService } from '../../services/auth.service';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let router: Router;
  let userSignal: ReturnType<
    typeof signal<{ uid: string; email: string; displayName?: string; photoURL?: string } | null>
  >;
  let mockAuthService: {
    user: ReturnType<
      typeof signal<{ uid: string; email: string; displayName?: string; photoURL?: string } | null>
    >;
    logout: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    userSignal = signal<{ uid: string; email: string; displayName?: string; photoURL?: string } | null>(
      null,
    );
    mockAuthService = {
      user: userSignal,
      logout: vi.fn().mockReturnValue(of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('creates and hides navbar when no user is signed in', () => {
    expect(component).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).querySelector('nav')).toBeNull();
  });

  it('renders signed-in user info and navigates to /login on sign out', async () => {
    userSignal.set({ uid: 'user-1', email: 'owner@example.com', displayName: 'Test Owner' });
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Test Owner');

    const logoutBtn = compiled.querySelector('button.btn-logout') as HTMLButtonElement | null;
    expect(logoutBtn).not.toBeNull();
    logoutBtn?.click();
    await fixture.whenStable();

    expect(mockAuthService.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
