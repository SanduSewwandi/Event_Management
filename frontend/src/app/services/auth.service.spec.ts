import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthResponse } from '../models/auth.model';
import { AuthService } from './auth.service';

const SESSION_KEY = 'evently_session';
const API_ME = 'http://localhost:8084/api/auth/me';

describe('AuthService role state', () => {
  beforeEach(() => {
    sessionStorage.removeItem(SESSION_KEY);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem(SESSION_KEY);
  });

  it('normalizes the ADMIN role returned by login before checking privileges', async () => {
    const authService = TestBed.inject(AuthService);
    const login = firstValueFrom(
      authService.login({ email: 'admin@example.invalid', password: 'test-password' })
    );
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8084/api/auth/login')
      .flush(authResponse(' admin '));
    await login;

    expect(authService.userRole()).toBe('ADMIN');
    expect(authService.isAdmin()).toBe(true);
    expect(authService.isOrganizer()).toBe(true);
  });

  it('keeps USER privileges distinct from administrator privileges', () => {
    storeSession(' user ');

    const authService = TestBed.inject(AuthService);

    expect(authService.userRole()).toBe('USER');
    expect(authService.isRegularUser()).toBe(true);
    expect(authService.isOrganizer()).toBe(false);
    expect(authService.isAdmin()).toBe(false);
  });

  it('preserves organizer privileges without granting administrator access', () => {
    storeSession(' Organizer ');

    const authService = TestBed.inject(AuthService);

    expect(authService.userRole()).toBe('ORGANIZER');
    expect(authService.isOrganizer()).toBe(true);
    expect(authService.isAdmin()).toBe(false);
    expect(authService.isRegularUser()).toBe(false);
  });

  it('refreshes a stale stored role and shares one request for the session', async () => {
    storeSession('USER');
    const authService = TestBed.inject(AuthService);

    const firstRefresh = authService.refreshSession();
    const secondRefresh = authService.refreshSession();
    const request = TestBed.inject(HttpTestingController).expectOne(API_ME);
    request.flush(authResponse(' admin ', 'server-token'));

    await expect(Promise.all([firstRefresh, secondRefresh])).resolves.toEqual([
      true,
      true,
    ]);
    expect(authService.isAdmin()).toBe(true);
    expect(authService.userRole()).toBe('ADMIN');
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY)!).token).toBe(
      'test-session-token'
    );
    await expect(authService.refreshSession()).resolves.toBe(true);
    TestBed.inject(HttpTestingController).expectNone(API_ME);
  });

  it('replaces a stale ADMIN role when the backend returns USER', async () => {
    storeSession('ADMIN');
    const authService = TestBed.inject(AuthService);

    const refresh = authService.refreshSession();
    TestBed.inject(HttpTestingController)
      .expectOne(API_ME)
      .flush(authResponse(' user '));

    await expect(refresh).resolves.toBe(true);
    expect(authService.userRole()).toBe('USER');
    expect(authService.isAdmin()).toBe(false);
    expect(authService.isRegularUser()).toBe(true);
  });
});

function storeSession(role: string): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      id: 7,
      fullName: 'Test User',
      email: 'test@example.invalid',
      role,
      token: 'test-session-token',
      message: '',
    })
  );
}

function authResponse(role: string, token = 'backend-session-token'): AuthResponse {
  return {
    id: 7,
    fullName: 'Test User',
    email: 'test@example.invalid',
    role,
    token,
    message: 'User profile retrieved',
  };
}
