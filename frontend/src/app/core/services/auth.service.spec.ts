import { TestBed } from '@angular/core/testing';
import type { Auth, NextOrObserver, Unsubscribe, User } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { type Mock, vi } from 'vitest';
import { AuthService, FIREBASE_AUTH } from './auth.service';

interface MockAuthControl {
  auth: Auth;
  emitUser: (user: User | null) => void;
  setPersistenceSpy: Mock;
  signOutSpy: Mock;
  unsubscribeSpy: Mock;
}

function createMockUser(token = 'mock-jwt-token'): User {
  return {
    uid: 'user-123',
    email: 'test@example.com',
    getIdToken: vi.fn().mockResolvedValue(token),
  } as unknown as User;
}

function createMockAuth(initialUser: User | null = null): MockAuthControl {
  let authStateCallback: ((user: User | null) => void) | null = null;
  const unsubscribeSpy = vi.fn();
  const setPersistenceSpy = vi.fn().mockResolvedValue(undefined);
  const signOutSpy = vi.fn().mockResolvedValue(undefined);

  const mockAuth = {
    currentUser: initialUser,
    setPersistence: setPersistenceSpy,
    signOut: signOutSpy,
    onAuthStateChanged: (nextOrObserver: NextOrObserver<User>): Unsubscribe => {
      if (typeof nextOrObserver === 'function') {
        authStateCallback = nextOrObserver;
      } else {
        authStateCallback = (user: User | null) => nextOrObserver.next(user);
      }
      return unsubscribeSpy;
    },
  } as unknown as Auth;

  return {
    auth: mockAuth,
    emitUser: (user: User | null) => {
      (mockAuth as { currentUser: User | null }).currentUser = user;
      authStateCallback?.(user);
    },
    setPersistenceSpy,
    signOutSpy,
    unsubscribeSpy,
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let mockControl: MockAuthControl;

  function setup(initialUser: User | null = null): void {
    mockControl = createMockAuth(initialUser);
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: FIREBASE_AUTH, useValue: mockControl.auth },
      ],
    });
    service = TestBed.inject(AuthService);
  }

  describe('initialization', () => {
    it('should configure session storage persistence', () => {
      setup();

      expect(mockControl.setPersistenceSpy).toHaveBeenCalled();
    });

    it('should initialize user signal with auth.currentUser', () => {
      const existingUser = createMockUser();
      setup(existingUser);

      expect(service.user()).toBe(existingUser);
    });

    it('should update user signal when auth state changes', () => {
      setup(null);
      const signedInUser = createMockUser();

      mockControl.emitUser(signedInUser);

      expect(service.user()).toBe(signedInUser);
    });

    it('should unsubscribe from auth state listener on destroy', () => {
      setup();

      TestBed.resetTestingModule();

      expect(mockControl.unsubscribeSpy).toHaveBeenCalled();
    });
  });

  describe('getToken()', () => {
    describe('when no user is signed in', () => {
      it('should return null', async () => {
        setup(null);

        const token = await service.getToken();

        expect(token).toBeNull();
      });
    });

    describe('when a user is signed in', () => {
      it('should return the Firebase ID token', async () => {
        const signedInUser = createMockUser('valid-token-abc');
        setup(signedInUser);

        const token = await service.getToken();

        expect(token).toBe('valid-token-abc');
      });
    });
  });

  describe('logout()', () => {
    it('should call Firebase signOut', async () => {
      setup(createMockUser());

      await firstValueFrom(service.logout());

      expect(mockControl.signOutSpy).toHaveBeenCalled();
    });

    it('should clear sessionStorage after signOut resolves', async () => {
      setup(createMockUser());
      const clearSpy = vi.spyOn(Storage.prototype, 'clear');

      await firstValueFrom(service.logout());

      expect(clearSpy).toHaveBeenCalled();
    });
  });
});
