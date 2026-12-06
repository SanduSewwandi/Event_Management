import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { PlatformAnnouncement, PlatformInfo } from '../models/admin.model';

@Injectable({ providedIn: 'root' })
export class PlatformInfoService {
  private readonly http = inject(HttpClient);

  getInfo(): Observable<PlatformInfo> {
    return this.http.get<PlatformInfo>('http://localhost:8084/api/platform-info').pipe(
      catchError((error: HttpErrorResponse) => {
        const message = error.error?.message ??
          (error.status === 0 ? 'Platform configuration is unavailable.' : 'Unable to load platform configuration.');
        return throwError(() => new Error(message));
      })
    );
  }

  getAnnouncements(): Observable<PlatformAnnouncement[]> {
    return this.http.get<PlatformAnnouncement[]>('http://localhost:8084/api/announcements').pipe(
      catchError((error: HttpErrorResponse) => {
        const message = error.error?.message ??
          (error.status === 0 ? 'Public announcements are unavailable.' : 'Unable to load public announcements.');
        return throwError(() => new Error(message));
      })
    );
  }
}
