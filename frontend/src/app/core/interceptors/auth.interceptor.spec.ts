import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let mockAuthService: { getToken: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockAuthService = {
      getToken: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: mockAuthService },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('attaches Authorization Bearer header when a token is available', async () => {
    mockAuthService.getToken.mockResolvedValue('firebase-jwt-123');

    const responsePromise = new Promise<unknown>((resolve) => {
      http.get('/api/v1/budgets').subscribe(resolve);
    });

    await Promise.resolve();
    await Promise.resolve();

    const req = httpMock.expectOne('/api/v1/budgets');
    expect(req.request.headers.get('Authorization')).toBe('Bearer firebase-jwt-123');
    req.flush({ items: [] });

    await responsePromise;
  });

  it('sends the request without Authorization header when getToken returns null', async () => {
    mockAuthService.getToken.mockResolvedValue(null);

    const responsePromise = new Promise<unknown>((resolve) => {
      http.get('/api/v1/budgets').subscribe(resolve);
    });

    await Promise.resolve();
    await Promise.resolve();

    const req = httpMock.expectOne('/api/v1/budgets');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ items: [] });

    await responsePromise;
  });

  it('falls back to sending the request without Authorization header when getToken rejects', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockAuthService.getToken.mockRejectedValue(new Error('Auth not initialized'));

    const responsePromise = new Promise<unknown>((resolve) => {
      http.get('/api/v1/budgets').subscribe(resolve);
    });

    await Promise.resolve();
    await Promise.resolve();

    const req = httpMock.expectOne('/api/v1/budgets');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ items: [] });

    await responsePromise;
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
