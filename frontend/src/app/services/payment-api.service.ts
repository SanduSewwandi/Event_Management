import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  PaymentInitiationRequest,
  PaymentInitiationResponse,
  PaymentStatusResponse,
} from '../models/payment.model';

const API_BASE = 'http://localhost:8084/api/payments';

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly http = inject(HttpClient);

  initiate(eventId: number, request: PaymentInitiationRequest): Observable<PaymentInitiationResponse> {
    return this.http.post<PaymentInitiationResponse>(
      `${API_BASE}/events/${eventId}/initiate`,
      request,
    );
  }

  getStatus(paymentId: string): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(`${API_BASE}/${encodeURIComponent(paymentId)}/status`);
  }

  getMyPayments(): Observable<PaymentStatusResponse[]> {
    return this.http.get<PaymentStatusResponse[]>(`${API_BASE}/my-payments`);
  }
}
