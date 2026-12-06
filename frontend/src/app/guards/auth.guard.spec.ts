import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adminGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

const SESSION_KEY = 'evently_session';
const API_ME = 'http://localhost:8084/api/auth/me';

describe('adminGuard', () => {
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

  it('waits for the refreshed ADMIN role before granting access', async () => {
    storeSession('USER');

    const decision = resolveGuard(runAdminGuard());

    let settled = false;
    void decision.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    TestBed.inject(HttpTestingController)
      .expectOne(API_ME)
      .flush(authResponse(' admin '));

    await expect(decision).resolves.toBe(true);
  });

  it('redirects a stale ADMIN session when the backend returns USER', async () => {
    storeSession('ADMIN');

    const decision = runAdminGuard();
    TestBed.inject(HttpTestingController)
      .expectOne(API_ME)
      .flush(authResponse('USER'));

    const result = await resolveGuard(decision);
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('denies access when refreshing the session fails', async () => {
    storeSession('ADMIN');

    const decision = runAdminGuard();
    TestBed.inject(HttpTestingController)
      .expectOne(API_ME)
      .flush({ message: 'Unavailable' }, { status: 503, statusText: 'Unavailable' });

    const result = await resolveGuard(decision);
    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
    expect(TestBed.inject(AuthService).isAdmin()).toBe(false);
  });
});

function runAdminGuard() {
  return TestBed.runInInjectionContext(() =>
    adminGuard(
      {} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot
    )
  );
}

function resolveGuard(
  result: ReturnType<typeof runAdminGuard>
): Promise<boolean | UrlTree | RedirectCommand> {
  if (result instanceof Promise) {
    return result;
  }
  if (result instanceof Observable) {
    return firstValueFrom(result);
  }
  return Promise.resolve(result);
}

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

function authResponse(role: string) {
  return {
    id: 7,
    fullName: 'Test User',
    email: 'test@example.invalid',
    role,
    token: 'backend-session-token',
    message: 'User profile retrieved',
  };
}
