import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiEvent } from '../../../models/event.model';
import { ManageEventsComponent } from './manage-events';

const EVENTS_URL = 'http://localhost:8084/api/organizer/events';
const eventResponse: ApiEvent = {
  id: 31,
  title: 'Managed event',
  description: 'Organizer-owned data',
  startDateTime: '2026-12-10T10:00:00',
  location: 'Event venue',
  category: 'TECHNOLOGY',
  capacity: 10,
  status: 'DRAFT',
  registeredCount: 4,
  availableSeats: 6,
};

describe('ManageEventsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ManageEventsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads own events once and shows ticket totals and available seats', async () => {
    const fixture = TestBed.createComponent(ManageEventsComponent);
    fixture.detectChanges();
    const request = http.expectOne(EVENTS_URL);

    fixture.componentInstance.loadEvents();
    http.expectNone(EVENTS_URL);
    request.flush([eventResponse]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('4 / 10 registered');
    expect(fixture.nativeElement.textContent).toContain('6 seats available');
  });

  it('shows a load error instead of an empty state and retries the list request', async () => {
    const fixture = TestBed.createComponent(ManageEventsComponent);
    fixture.detectChanges();
    http.expectOne(EVENTS_URL).flush(
      { message: 'Events temporarily unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Events temporarily unavailable');
    expect(fixture.nativeElement.textContent).toContain('Your events could not be loaded.');
    expect(fixture.nativeElement.textContent).not.toContain('You have not created any events yet.');

    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    http.expectOne(EVENTS_URL).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('You have not created any events yet.');
  });

  it('loads registrations and prevents duplicate publish requests', async () => {
    const fixture = TestBed.createComponent(ManageEventsComponent);
    fixture.detectChanges();
    http.expectOne(EVENTS_URL).flush([eventResponse]);
    await fixture.whenStable();
    fixture.detectChanges();

    const registrationsButton = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Registrations'));
    expect(registrationsButton).toBeDefined();
    registrationsButton?.click();
    const registrationsRequest = http.expectOne(`${EVENTS_URL}/31/registrations`);
    registrationsRequest.flush([
      {
        id: 1,
        eventId: 31,
        eventTitle: 'Managed event',
        attendeeName: 'Attendee One',
        attendeeEmail: 'one@example.test',
        ticketCount: 2,
        status: 'CONFIRMED',
        registeredAt: '2026-12-01T10:00:00',
      },
      {
        id: 2,
        eventId: 31,
        eventTitle: 'Managed event',
        attendeeName: 'Attendee Two',
        attendeeEmail: 'two@example.test',
        ticketCount: 5,
        status: 'CANCELLED',
        registeredAt: '2026-12-02T10:00:00',
      },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Attendee One');
    expect(fixture.nativeElement.textContent).toContain('one@example.test');
    expect(fixture.nativeElement.textContent).toContain('Confirmed Tickets: 2');

    fixture.componentInstance.publishEvent(eventResponse.id);
    fixture.componentInstance.publishEvent(eventResponse.id);
    const publishRequest = http.expectOne(`${EVENTS_URL}/31/publish`);
    expect(publishRequest.request.method).toBe('PATCH');
    publishRequest.flush({ ...eventResponse, status: 'PUBLISHED' });
    await fixture.whenStable();
    http.expectOne(EVENTS_URL).flush([{ ...eventResponse, status: 'PUBLISHED' }]);
    await fixture.whenStable();
    expect(fixture.componentInstance.actionMessage).toContain('published successfully');
  });
});
