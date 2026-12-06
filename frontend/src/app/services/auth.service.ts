import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, firstValueFrom, tap, throwError, of } from 'rxjs';
import { Router } from '@angular/router';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  ApiErrorBody,
  CreateOrganizerRequest,
  OrganizerRequestResponse,
} from '../models/auth.model';

const API_AUTH = 'http://localhost:8084/api/auth';
const API_REQUESTS = 'http://localhost:8084/api/organizer-requests';
const API_ADMIN = 'http://localhost:8084/api/admin';
const SESSION_KEY = 'evently_session';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  // Reactive session state — read the stored session on startup
  private readonly _session = signal<AuthResponse | null>(this.loadSession());
  private readonly validatedRoleToken = signal<string | null>(null);
  private sessionRefresh: { token: string; result: Promise<boolean> } | null = null;

  /** The currently signed-in user, or null if not authenticated. */
  readonly currentUser = this._session.asReadonly();

  /** True when any user is signed in. */
  readonly isLoggedIn = computed(() => this._session() !== null);

  /** User role ('USER' | 'ORGANIZER' | 'ADMIN' | null) */
  readonly userRole = computed(() => normalizeRole(this._session()?.role));

  /** True if user has ORGANIZER or ADMIN privileges */
  readonly isOrganizer = computed(
    () => this.userRole() === 'ORGANIZER' || this.isAdmin()
  );

  /** True if user is ADMIN */
  readonly isAdmin = computed(
    () =>
      this.validatedRoleToken() === this._session()?.token &&
      this.userRole() === 'ADMIN'
  );

  /** True if user is regular USER */
  readonly isRegularUser = computed(() => this.userRole() === 'USER');

  // ── Public Authentication API ─────────────────────────────────────────────

  /**
   * POST /api/auth/login
   */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_AUTH}/login`, credentials)
      .pipe(
        tap((response) => this.persistSession(response, true)),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * POST /api/auth/register
   */
  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_AUTH}/register`, request)
      .pipe(
        tap((response) => this.persistSession(response, true)),
        catchError((err) => this.handleError(err))
      );
  }

  /**
   * GET /api/auth/me
   * Fetches latest user details and role from backend, updating current session.
   */
  refreshCurrentUser(): Observable<AuthResponse | null> {
    const current = this._session();
    if (!current?.token) {
      return of(null);
    }

    return this.http.get<AuthResponse>(`${API_AUTH}/me`).pipe(
      tap((updated) => {
        if (this._session()?.token !== current.token) {
          return;
        }
        // Keep the existing token if the response message is generic
        const fullResponse: AuthResponse = {
          ...updated,
          token: current.token,
        };
        this.persistSession(fullResponse, true);
      }),
      catchError((err) => {
        // If session is expired or invalid, log out
        if (err.status === 401) {
          this.logout();
        }
        return of(null);
      })
    );
  }

  /**
   * Refreshes the current session once per token and shares the result with
   * application startup and route guards.
   */
  refreshSession(): Promise<boolean> {
    const token = this._session()?.token;
    if (!token) {
      return Promise.resolve(false);
    }

    if (this.sessionRefresh?.token === token) {
      return this.sessionRefresh.result;
    }

    const result = firstValueFrom(this.refreshCurrentUser()).then(
      (updated) => updated !== null && this._session()?.token === token
    );
    this.sessionRefresh = { token, result };
    return result;
  }

  /** Clears the local session and notifies the backend. */
  logout(): void {
    const current = this._session();
    if (current?.token) {
      this.http.post(`${API_AUTH}/logout`, {}).subscribe({
        next: () => {},
        error: () => {},
      });
    }
    this.invalidateSession();
    this.router.navigate(['/login']);
  }

  /** Clears local authentication state without making another request. */
  invalidateSession(): void {
    this._session.set(null);
    this.validatedRoleToken.set(null);
    this.sessionRefresh = null;
    sessionStorage.removeItem(SESSION_KEY);
  }

  // ── Organizer Access Requests ─────────────────────────────────────────────

  /**
   * POST /api/organizer-requests
   */
  submitOrganizerRequest(
    request: CreateOrganizerRequest
  ): Observable<OrganizerRequestResponse> {
    return this.http
      .post<OrganizerRequestResponse>(API_REQUESTS, request)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * GET /api/organizer-requests/my-status
   */
  getMyOrganizerRequestStatus(): Observable<OrganizerRequestResponse | null> {
    return this.http
      .get<OrganizerRequestResponse | null>(`${API_REQUESTS}/my-status`)
      .pipe(catchError(() => of(null)));
  }

  /**
   * GET /api/admin/organizer-requests
   */
  getAdminOrganizerRequests(
    status?: string
  ): Observable<OrganizerRequestResponse[]> {
    const url = status
      ? `${API_ADMIN}/organizer-requests?status=${status}`
      : `${API_ADMIN}/organizer-requests`;
    return this.http
      .get<OrganizerRequestResponse[]>(url)
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/admin/organizer-requests/:id/approve
   */
  approveOrganizerRequest(
    id: number,
    reviewNotes?: string
  ): Observable<OrganizerRequestResponse> {
    return this.http
      .post<OrganizerRequestResponse>(
        `${API_ADMIN}/organizer-requests/${id}/approve`,
        { reviewNotes }
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  /**
   * POST /api/admin/organizer-requests/:id/reject
   */
  rejectOrganizerRequest(
    id: number,
    reviewNotes?: string
  ): Observable<OrganizerRequestResponse> {
    return this.http
      .post<OrganizerRequestResponse>(
        `${API_ADMIN}/organizer-requests/${id}/reject`,
        { reviewNotes }
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private persistSession(response: AuthResponse, roleIsCurrent = false): void {
    if (this._session()?.token !== response.token) {
      this.validatedRoleToken.set(null);
      this.sessionRefresh = null;
    }
    this._session.set(response);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(response));
    if (roleIsCurrent) {
      this.validatedRoleToken.set(response.token);
      this.sessionRefresh = {
        token: response.token,
        result: Promise.resolve(true),
      };
    }
  }

  private loadSession(): AuthResponse | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthResponse) : null;
    } catch {
      return null;
    }
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let message = 'An unexpected error occurred. Please try again.';

    if (error.status === 0) {
      message =
        'Cannot reach the server. Please make sure the backend is running on port 8084.';
    } else if (error.status === 401) {
      const body = error.error as ApiErrorBody | undefined;
      message = body?.message ?? 'Invalid email or password.';
    } else if (error.status === 403) {
      const body = error.error as ApiErrorBody | undefined;
      message =
        body?.message ?? 'Access denied. You do not have permission for this action.';
    } else if (error.status === 409) {
      const body = error.error as ApiErrorBody | undefined;
      message =
        body?.message ?? 'A conflict occurred. Duplicate request detected.';
    } else if (error.status === 400) {
      const body = error.error as ApiErrorBody | undefined;
      message = body?.message ?? 'Please check the submitted values.';
    } else if (error.error?.message) {
      message = (error.error as ApiErrorBody).message;
    }

    return throwError(() => new Error(message));
  }
}

function normalizeRole(role: string | null | undefined): string | null {
  const normalized = role?.trim().toUpperCase();
  return normalized || null;
}
