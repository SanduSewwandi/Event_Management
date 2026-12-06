import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  try {
    const raw = sessionStorage.getItem('evently_session');
    if (raw) {
      const session = JSON.parse(raw);
      if (session && session.token) {
        req = req.clone({
          setHeaders: {
            Authorization: `Bearer ${session.token}`,
          },
        });
      }
    }
  } catch {
    // Ignore JSON parse error if invalid session
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Do not intercept login or register endpoint 401s (which represent invalid credentials)
      const isAuthAction =
        req.url.includes('/api/auth/login') ||
        req.url.includes('/api/auth/register') ||
        req.url.includes('/api/auth/logout');

      if (error.status === 401 && !isAuthAction) {
        authService.invalidateSession();

        const message =
          error.error?.message ||
          'Your session has expired. Please sign in again to continue.';

        router.navigate(['/login'], {
          queryParams: { sessionExpired: 'true', message },
        });
      }

      return throwError(() => error);
    })
  );
};
