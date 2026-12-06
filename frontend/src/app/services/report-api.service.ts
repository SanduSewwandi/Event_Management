import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';

export interface CreateContentReport {
  targetType: 'EVENT' | 'ORGANIZER';
  targetId: number;
  reason: string;
  details?: string;
}

@Injectable({ providedIn: 'root' })
export class ReportApiService {
  private readonly http = inject(HttpClient);

  submit(report: CreateContentReport): Observable<unknown> {
    return this.http.post('http://localhost:8084/api/reports', report).pipe(
      catchError((error: HttpErrorResponse) => {
        const message = error.error?.message ??
          (error.status === 0 ? 'The reporting service is unavailable.' : 'Unable to submit this report.');
        return throwError(() => new Error(message));
      })
    );
  }
}
