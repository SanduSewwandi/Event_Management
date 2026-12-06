import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { ApiRegistrationRequest, ApiRegistrationResponse } from '../models/event.model';

const API_BASE = 'http://localhost:8084/api';

@Injectable({
  providedIn: 'root',
})
export class RegistrationApiService {
  private readonly http = inject(HttpClient);

  /**
   * POST /api/registrations/events/{eventId}
   * Submits a registration for a given event.
   */
  register(
    eventId: number,
    request: ApiRegistrationRequest
  ): Observable<ApiRegistrationResponse> {
    return this.http
      .post<ApiRegistrationResponse>(
        `${API_BASE}/registrations/events/${eventId}`,
        request
      )
      .pipe(catchError(this.handleError));
  }

  /**
   * GET /api/registrations
   * Returns all registrations (admin use).
   */
  getAll(): Observable<ApiRegistrationResponse[]> {
    return this.http
      .get<ApiRegistrationResponse[]>(`${API_BASE}/registrations`)
      .pipe(catchError(this.handleError));
  }

  /**
   * GET /api/registrations/{id}
   */
  getById(id: number): Observable<ApiRegistrationResponse> {
    return this.http
      .get<ApiRegistrationResponse>(`${API_BASE}/registrations/${id}`)
      .pipe(catchError(this.handleError));
  }

  /**
   * PATCH /api/registrations/{id}/cancel
   */
  cancel(id: number): Observable<ApiRegistrationResponse> {
    return this.http
      .patch<ApiRegistrationResponse>(
        `${API_BASE}/registrations/${id}/cancel`,
        {}
      )
      .pipe(catchError(this.handleError));
  }

  /**
   * POST /api/registrations/{id}/claim
   * Requests an email verification token for an eligible guest registration.
   */
  requestGuestRegistrationClaim(id: number): Observable<void> {
    return this.http
      .post<void>(`${API_BASE}/registrations/${id}/claim`, {})
      .pipe(catchError((error) => this.handleClaimRequestError(error)));
  }

  /**
   * POST /api/registrations/claim/verify
   * Verifies an email token and links the guest registration to the current account.
   */
  verifyGuestRegistrationClaim(token: string): Observable<ApiRegistrationResponse> {
    return this.http
      .post<ApiRegistrationResponse>(`${API_BASE}/registrations/claim/verify`, {
        token,
      })
      .pipe(catchError((error) => this.handleClaimVerificationError(error)));
  }

  private handleClaimRequestError(error: HttpErrorResponse): Observable<never> {
    if (error.status === 401) {
      return throwError(
        () => new Error('Your session expired. Please sign in again to request a claim.')
      );
    }
    if (error.status === 403) {
      return throwError(
        () => new Error('Only USER accounts can claim guest registrations.')
      );
    }
    if (error.status === 503) {
      return throwError(
        () => new Error('Email verification is unavailable. Please try again later.')
      );
    }
    return this.handleError(error);
  }

  private handleClaimVerificationError(error: HttpErrorResponse): Observable<never> {
    if (error.status === 400) {
      return throwError(
        () =>
          new Error(
            'This verification token is invalid, expired, or already used. Check the latest email and request a new token if it has expired.'
          )
      );
    }
    if (error.status === 401) {
      return throwError(
        () => new Error('Your session expired. Please sign in again to verify this claim.')
      );
    }
    if (error.status === 403) {
      return throwError(
        () => new Error('Only USER accounts can verify guest registration claims.')
      );
    }
    return this.handleError(error);
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let message = 'An unexpected error occurred.';
    if (typeof error.error === 'string') {
      message = error.error;
    } else if (error.error?.message) {
      message = error.error.message;
    } else if (error.error?.detail) {
      message = error.error.detail;
    } else if (error.status === 409) {
      message =
        'You are already registered for this event, or the event is fully booked.';
    } else if (error.status === 404) {
      message = 'Event not found.';
    } else if (error.status === 0) {
      message =
        'Cannot connect to the backend server. Please ensure the Spring Boot backend is running on port 8084.';
    }
    return throwError(() => new Error(message));
  }
}
