import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRegistrationResponse } from '../../models/event.model';
import { authInterceptor } from '../../services/auth.interceptor';
import { MyRegistrationsComponent } from './my-registrations';

const API = 'http://localhost:8084/api';
const REGISTRATIONS_URL = `${API}/registrations/my-registrations`;
const registration: ApiRegistrationResponse = {
  id: 33,
  eventId: 8,
  eventTitle: 'My API Event',
  attendeeName: 'Current User',
  attendeeEmail: 'current@example.com',
  ticketCount: 2,
  status: 'CONFIRMED',
  registeredAt: '2026-12-01T10:00:00',
};

describe('MyRegistrationsComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem(
      'evently_session',
      JSON.stringify({
        id: 5,
        fullName: 'Current User',
        email: 'current@example.com',
        role: 'USER',
        token: 'user-session-token',
        message: '',
      }),
    );
    await TestBed.configureTestingModule({
      imports: [MyRegistrationsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem('evently_session');
    vi.unstubAllGlobals();
  });

  it('renders the authenticated user’s real registrations and sends the bearer token', () => {
    const fixture = TestBed.createComponent(MyRegistrationsComponent);
    fixture.detectChanges();

    const request = http.expectOne(REGISTRATIONS_URL);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer user-session-token');
    request.flush([registration]);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('My API Event');
    expect(fixture.nativeElement.textContent).toContain('2 Tickets');
    expect(fixture.nativeElement.textContent).toContain('CONFIRMED');
    expect(fixture.nativeElement.textContent).toContain('Dec 1, 2026');
  });

  it('shows the empty state only when the API returns an empty list', () => {
    const fixture = TestBed.createComponent(MyRegistrationsComponent);
    fixture.detectChanges();
    http.expectOne(REGISTRATIONS_URL).flush([]);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      "You haven't registered for any events yet",
    );
    expect(fixture.nativeElement.textContent).not.toContain('Unable to load registrations');
  });

  it('shows a useful load error and retries the current-user endpoint', () => {
    const fixture = TestBed.createComponent(MyRegistrationsComponent);
    fixture.detectChanges();
    http.expectOne(REGISTRATIONS_URL).flush(
      { message: 'Registrations are temporarily unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Registrations are temporarily unavailable.',
    );
    fixture.componentInstance.loadRegistrations();
    http.expectOne(REGISTRATIONS_URL).flush([registration]);
    fixture.detectChanges();
    expect(fixture.componentInstance.loadError).toBe('');
    expect(fixture.nativeElement.textContent).toContain('My API Event');
  });

  it('refreshes the API-owned list after cancellation', () => {
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
    const fixture = TestBed.createComponent(MyRegistrationsComponent);
    fixture.detectChanges();
    http.expectOne(REGISTRATIONS_URL).flush([registration]);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const cancelButton = Array.from(buttons).find((button) =>
      button.textContent.includes('Cancel Registration'),
    )!;
    cancelButton.click();
    const cancelRequest = http.expectOne(`${API}/registrations/33/cancel`);
    expect(cancelRequest.request.method).toBe('PATCH');
    expect(cancelRequest.request.headers.get('Authorization')).toBe('Bearer user-session-token');
    cancelRequest.flush({ ...registration, status: 'CANCELLED' });

    http.expectOne(REGISTRATIONS_URL).flush([{ ...registration, status: 'CANCELLED' }]);
    fixture.detectChanges();
    expect(fixture.componentInstance.successMessage).toContain('has been cancelled');
    expect(fixture.nativeElement.textContent).toContain('CANCELLED');
  });

  it('preserves the registration and clears pending state when cancellation fails', () => {
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
    const fixture = TestBed.createComponent(MyRegistrationsComponent);
    fixture.detectChanges();
    http.expectOne(REGISTRATIONS_URL).flush([registration]);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const cancelButton = Array.from(buttons).find((button) =>
      button.textContent.includes('Cancel Registration'),
    )!;
    cancelButton.click();
    http.expectOne(`${API}/registrations/33/cancel`).flush(
      { message: 'You can only cancel your own registrations.' },
      { status: 403, statusText: 'Forbidden' },
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.cancellingIds.size).toBe(0);
    expect(fixture.componentInstance.errorMessage).toBe('You can only cancel your own registrations.');
    expect(fixture.nativeElement.textContent).toContain('My API Event');
  });
});
