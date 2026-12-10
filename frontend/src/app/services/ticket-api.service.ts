import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CheckInResult,
  CheckInSummary,
  CheckedInTicket,
  EventTicket,
} from '../models/ticket.model';

const API_BASE = 'http://localhost:8084/api';

@Injectable({ providedIn: 'root' })
export class TicketApiService {
  private readonly http = inject(HttpClient);

  getMyTickets(): Observable<EventTicket[]> {
    return this.http.get<EventTicket[]>(`${API_BASE}/tickets/my-tickets`);
  }

  getMyTicket(ticketId: number): Observable<EventTicket> {
    return this.http.get<EventTicket>(`${API_BASE}/tickets/${ticketId}`);
  }

  verifyTicket(eventId: number, token: string): Observable<CheckInResult> {
    return this.http.post<CheckInResult>(
      `${API_BASE}/organizer/events/${eventId}/verify-ticket`,
      { token },
    );
  }

  checkIn(eventId: number, token: string): Observable<CheckInResult> {
    return this.http.post<CheckInResult>(
      `${API_BASE}/organizer/events/${eventId}/check-in`,
      { token },
    );
  }

  getCheckIns(eventId: number): Observable<CheckedInTicket[]> {
    return this.http.get<CheckedInTicket[]>(
      `${API_BASE}/organizer/events/${eventId}/check-ins`,
    );
  }

  getCheckInSummary(eventId: number): Observable<CheckInSummary> {
    return this.http.get<CheckInSummary>(
      `${API_BASE}/organizer/events/${eventId}/check-in-summary`,
    );
  }
}
