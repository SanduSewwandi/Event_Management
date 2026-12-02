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
