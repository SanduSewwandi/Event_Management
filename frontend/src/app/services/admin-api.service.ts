import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, TimeoutError, catchError, defaultIfEmpty, throwError, timeout } from 'rxjs';
import { OrganizerRequestResponse } from '../models/auth.model';
import {
  AdminAuditLog,
  AdminDashboard,
  AdminContentReport,
  AdminAnalytics,
  AdminEvent,
  AdminEventStatus,
  AdminListFilters,
  AdminOrganizerRequestFilters,
  AdminOrganizerRequestPage,
  AdminPage,
  AdminPayment,
  AdminPaymentFilters,
  AdminPlatformSettings,
  AdminRegistration,
  AdminUser,
  AdminUserFilters,
} from '../models/admin.model';

const API_ADMIN = 'http://localhost:8084/api/admin';
const ADMIN_DASHBOARD_TIMEOUT_MS = 15_000;

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  getDashboard(): Observable<AdminDashboard | null> {
    return this.http.get<AdminDashboard | null>(`${API_ADMIN}/dashboard`).pipe(
      timeout({ first: ADMIN_DASHBOARD_TIMEOUT_MS }),
      defaultIfEmpty(null),
      catchError((error: unknown) => this.handleError(error)),
    );
  }

  getUsers(filters: AdminUserFilters): Observable<AdminPage<AdminUser>> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.role) params = params.set('role', filters.role);
    if (filters.active !== undefined) params = params.set('active', filters.active);

    return this.http
      .get<AdminPage<AdminUser>>(`${API_ADMIN}/users`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateUserRole(id: number, role: AdminUser['role']): Observable<AdminUser> {
    return this.http
      .patch<AdminUser>(`${API_ADMIN}/users/${id}/role`, { role })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateUserStatus(id: number, active: boolean, reason?: string): Observable<AdminUser> {
    return this.http
      .patch<AdminUser>(`${API_ADMIN}/users/${id}/status`, {
        active,
        reason,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getOrganizerRequests(
    filters: AdminOrganizerRequestFilters,
  ): Observable<AdminOrganizerRequestPage> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.status) params = params.set('status', filters.status);

    return this.http
      .get<AdminOrganizerRequestPage>(`${API_ADMIN}/organizer-requests`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  approveOrganizerRequest(id: number, reviewNotes?: string): Observable<OrganizerRequestResponse> {
    return this.http
      .post<OrganizerRequestResponse>(`${API_ADMIN}/organizer-requests/${id}/approve`, {
        reviewNotes,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  rejectOrganizerRequest(id: number, reviewNotes: string): Observable<OrganizerRequestResponse> {
    return this.http
      .post<OrganizerRequestResponse>(`${API_ADMIN}/organizer-requests/${id}/reject`, {
        reviewNotes,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getAuditLogs(page: number, size: number): Observable<AdminPage<AdminAuditLog>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http
      .get<AdminPage<AdminAuditLog>>(`${API_ADMIN}/audit-logs`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getEvents(filters: AdminListFilters): Observable<AdminPage<AdminEvent>> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.status) params = params.set('status', filters.status);
    return this.http
      .get<AdminPage<AdminEvent>>(`${API_ADMIN}/events`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateEventStatus(id: number, status: AdminEventStatus, reason: string): Observable<AdminEvent> {
    return this.http
      .patch<AdminEvent>(`${API_ADMIN}/events/${id}/status`, {
        status,
        reason,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getRegistrations(filters: AdminListFilters): Observable<AdminPage<AdminRegistration>> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.status) params = params.set('status', filters.status);
    return this.http
      .get<AdminPage<AdminRegistration>>(`${API_ADMIN}/registrations`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getReports(filters: AdminListFilters): Observable<AdminPage<AdminContentReport>> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.status) params = params.set('status', filters.status);
    return this.http
      .get<AdminPage<AdminContentReport>>(`${API_ADMIN}/reports`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  reviewReport(
    id: number,
    status: AdminContentReport['status'],
    notes: string,
  ): Observable<AdminContentReport> {
    return this.http
      .post<AdminContentReport>(`${API_ADMIN}/reports/${id}/review`, {
        status,
        notes,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getAnalytics(from: string, to: string): Observable<AdminAnalytics> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http
      .get<AdminAnalytics>(`${API_ADMIN}/analytics`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  exportAnalytics(from: string, to: string): Observable<Blob> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http
      .get(`${API_ADMIN}/analytics/export`, { params, responseType: 'blob' })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getPlatformSettings(): Observable<AdminPlatformSettings> {
    return this.http
      .get<AdminPlatformSettings>(`${API_ADMIN}/settings`)
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateTicketLimit(maxTicketsPerRegistration: number): Observable<AdminPlatformSettings> {
    return this.http
      .put<AdminPlatformSettings>(`${API_ADMIN}/settings/rules`, {
        maxTicketsPerRegistration,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateCategory(category: string, enabled: boolean): Observable<AdminPlatformSettings> {
    return this.http
      .put<AdminPlatformSettings>(
        `${API_ADMIN}/settings/categories/${encodeURIComponent(category)}`,
        { enabled },
      )
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  createAnnouncement(message: string, enabled: boolean): Observable<AdminPlatformSettings> {
    return this.http
      .post<AdminPlatformSettings>(`${API_ADMIN}/settings/announcements`, {
        message,
        enabled,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  updateAnnouncement(
    id: number,
    message: string,
    enabled: boolean,
  ): Observable<AdminPlatformSettings> {
    return this.http
      .put<AdminPlatformSettings>(`${API_ADMIN}/settings/announcements/${id}`, {
        message,
        enabled,
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  getPayments(filters: AdminPaymentFilters): Observable<AdminPage<AdminPayment>> {
    let params = new HttpParams().set('page', filters.page).set('size', filters.size);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.status) params = params.set('status', filters.status);
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);

    return this.http
      .get<AdminPage<AdminPayment>>(`${API_ADMIN}/payments`, { params })
      .pipe(catchError((error: HttpErrorResponse) => this.handleError(error)));
  }

  private handleError(error: unknown): Observable<never> {
    const message =
      error instanceof TimeoutError
        ? 'Dashboard data took too long to load. Please retry.'
        : error instanceof HttpErrorResponse
          ? (error.error?.message ??
            (error.status === 0
              ? 'The administration service is unavailable. Try again shortly.'
              : 'The requested Admin operation failed. Please try again.'))
          : 'The requested Admin operation failed. Please try again.';
    return throwError(() => new Error(message));
  }
}
