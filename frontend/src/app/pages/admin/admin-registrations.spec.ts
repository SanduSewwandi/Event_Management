import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminPage, AdminRegistration } from '../../models/admin.model';
import { AdminRegistrationsComponent } from './admin-registrations';

const REGISTRATIONS_URL = 'http://localhost:8084/api/admin/registrations';

describe('AdminRegistrationsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminRegistrationsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders paginated registration data and applies filters', async () => {
    const fixture = TestBed.createComponent(AdminRegistrationsComponent);
    fixture.componentInstance.search = 'attendee@example.com';
    fixture.componentInstance.status = 'CONFIRMED';
    fixture.detectChanges();

    const request = expectRegistrationsRequest(http);
    expect(request.request.params.get('search')).toBe('attendee@example.com');
    expect(request.request.params.get('status')).toBe('CONFIRMED');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');
    request.flush(registrationsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Attendee One');
    expect(fixture.nativeElement.textContent).toContain('61 registrations');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 4');
    expect(fixture.componentInstance.loading).toBe(false);

    fixture.componentInstance.goToPage(1);
    const nextPage = expectRegistrationsRequest(http);
    expect(nextPage.request.params.get('page')).toBe('1');
    nextPage.flush(registrationsPage(1));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Page 2 of 4');
    expect(fixture.componentInstance.registrations.number).toBe(1);
    expect(fixture.componentInstance.registrations.size).toBe(20);
    fixture.destroy();
  });

  it('shows a genuine empty state after a successful empty page', async () => {
    const fixture = TestBed.createComponent(AdminRegistrationsComponent);
    fixture.detectChanges();
    expectRegistrationsRequest(http).flush(registrationsPage(0, 0, 0, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain(
      'No registrations match these filters.'
    );
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('displays API errors, completes loading, and retries successfully', async () => {
    const fixture = TestBed.createComponent(AdminRegistrationsComponent);
    fixture.detectChanges();
    expectRegistrationsRequest(http).flush(
      { message: 'Registration data is unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Registration data is unavailable.');
    expect(fixture.nativeElement.textContent).toContain(
      'Registrations could not be loaded.'
    );
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectRegistrationsRequest(http).flush(registrationsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Attendee One');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });
});

function registrationRecord(id = 1): AdminRegistration {
  return {
    id,
    eventId: 31,
    eventTitle: 'Event 31',
    attendeeName: `Attendee ${id === 1 ? 'One' : id}`,
    attendeeEmail: `attendee${id}@example.com`,
    ticketCount: 2,
    status: 'CONFIRMED',
    registeredAt: '2026-12-01T10:00:00',
  };
}

function registrationsPage(
  number = 0,
  totalElements = 61,
  totalPages = 4,
  content: AdminRegistration[] = [registrationRecord()]
): AdminPage<AdminRegistration> {
  return {
    content,
    totalElements,
    totalPages,
    number,
    size: 20,
    first: number === 0,
    last: number >= totalPages - 1,
  };
}

function expectRegistrationsRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === REGISTRATIONS_URL);
}
