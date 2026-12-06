import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.setItem(
      'evently_session',
      JSON.stringify({
        id: 5,
        fullName: 'Current User',
        email: 'current@example.com',
        role: 'USER',
        token: 'user-session-token',
        message: '',
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem('evently_session');
  });

  it('attaches the bearer token and clears reactive session state on an expired-session response', () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.inject(HttpClient).get('/api/registrations/my-registrations').subscribe({
      error: () => {},
    });

    const request = http.expectOne('/api/registrations/my-registrations');
    expect(request.request.headers.get('Authorization')).toBe('Bearer user-session-token');
    request.flush(
      { message: 'Your session has expired.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(auth.currentUser()).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
    expect(sessionStorage.getItem('evently_session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(
      ['/login'],
      expect.objectContaining({ queryParams: expect.objectContaining({ sessionExpired: 'true' }) }),
    );
  });
});
