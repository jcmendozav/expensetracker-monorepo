import { DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
import {
  Auth,
  browserSessionPersistence,
  getIdToken,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { from, Observable } from 'rxjs';

export const FIREBASE_AUTH = new InjectionToken<Auth>('FIREBASE_AUTH');

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly auth = inject(FIREBASE_AUTH);
  private readonly destroyRef = inject(DestroyRef);

  private readonly userSignal = signal<User | null>(this.auth.currentUser);
  readonly user = this.userSignal.asReadonly();

  constructor() {
    this.setSessionStoragePersistence();
    const unsubscribe = onAuthStateChanged(this.auth, (firebaseUser) => {
      this.userSignal.set(firebaseUser);
    });
    this.destroyRef.onDestroy(unsubscribe);
  }

  private setSessionStoragePersistence(): void {
    void setPersistence(this.auth, browserSessionPersistence).catch((error: unknown) => {
      console.error('Failed to set auth persistence:', error);
    });
  }

  login(email: string, password: string): Observable<void> {
    const promise = signInWithEmailAndPassword(this.auth, email, password).then(
      () => {
        //
      }
    );
    return from(promise);
  }

  async googleLogin(): Promise<void> {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(this.auth, provider);
      const user = result.user;
      if (!user) {
        throw new Error('Google-Login error');
      }
    } catch (error) {
      console.error('Google-Login error:', error);
      throw error;
    }
  }

  logout(): Observable<void> {
    const promise = signOut(this.auth).then(() => {
      sessionStorage.clear();
    });
    return from(promise);
  }

  /**
   * Retrieves the current JWT (ID Token).
   * This is used by the HttpInterceptor to talk to Spring Boot.
   */
  async getToken(): Promise<string | null> {
    const currentUser = this.auth.currentUser;
    if (!currentUser) return null;

    try {
      // Retrieves the token, refreshing it if it's near expiration
      return await getIdToken(currentUser);
    } catch (error) {
      console.error('Error getting Firebase ID Token:', error);
      return null;
    }
  }

  async loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    // Switch back to Popup
    return await signInWithPopup(this.auth, provider);
  }

  getRedirectResult() {
    return getRedirectResult(this.auth);
  }
}
