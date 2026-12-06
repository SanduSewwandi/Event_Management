import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminEvent, AdminPage } from '../../models/admin.model';
import { AdminEventsComponent } from './admin-events';

const EVENTS_URL = 'http://localhost:8084/api/admin/events';

describe('AdminEventsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminEventsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders the paginated response and applies event filters and page metadata', async () => {
    const fixture = TestBed.createComponent(AdminEventsComponent);
    fixture.componentInstance.search = 'conference';
    fixture.componentInstance.status = 'PUBLISHED';
    fixture.detectChanges();

    const firstRequest = expectEventsRequest(http);
    expect(firstRequest.request.params.get('search')).toBe('conference');
    expect(firstRequest.request.params.get('status')).toBe('PUBLISHED');
    expect(firstRequest.request.params.get('page')).toBe('0');
    expect(firstRequest.request.params.get('size')).toBe('20');
    firstRequest.flush(eventsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Event 1');
    expect(fixture.nativeElement.textContent).toContain('41 events');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 3');
    expect(fixture.componentInstance.loading).toBe(false);

    fixture.componentInstance.goToPage(1);
    const secondRequest = expectEventsRequest(http);
    expect(secondRequest.request.params.get('page')).toBe('1');
    secondRequest.flush(eventsPage(1));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Page 2 of 3');
    expect(fixture.componentInstance.events.number).toBe(1);
    expect(fixture.componentInstance.events.size).toBe(20);
    fixture.destroy();
  });

  it('shows an empty state for a successful page without events', async () => {
    const fixture = TestBed.createComponent(AdminEventsComponent);
    fixture.detectChanges();
    expectEventsRequest(http).flush(eventsPage(0, 0, 0, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No events match these filters.');
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('clears loading after a read failure and retries the list request', async () => {
    const fixture = TestBed.createComponent(AdminEventsComponent);
    fixture.detectChanges();
    expectEventsRequest(http).flush(
      { message: 'Event data is unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Event data is unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Events could not be loaded.');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectEventsRequest(http).flush(eventsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Event 1');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('refreshes after moderation and renders mutation errors without masking data', async () => {
    const fixture = TestBed.createComponent(AdminEventsComponent);
    fixture.detectChanges();
    expectEventsRequest(http).flush(eventsPage(0, 1, 1, [eventRecord()]));
    await fixture.whenStable();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(window, 'prompt').mockReturnValue('Policy review');

    fixture.componentInstance.togglePublished(eventRecord());
    const update = http.expectOne(`${EVENTS_URL}/1/status`);
    expect(update.request.body).toEqual({ status: 'UNPUBLISHED', reason: 'Policy review' });
    update.flush(eventRecord({ status: 'UNPUBLISHED' }));
    expectEventsRequest(http).flush(eventsPage(0, 1, 1, [eventRecord({ status: 'UNPUBLISHED' })]));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Event unpublished successfully.');
    expect(fixture.componentInstance.savingId).toBeNull();

    fixture.componentInstance.togglePublished(eventRecord({ status: 'UNPUBLISHED' }));
    http.expectOne(`${EVENTS_URL}/1/status`).flush(
      { message: 'Moderation was rejected.' },
      { status: 403, statusText: 'Forbidden' }
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Moderation was rejected.');
    expect(fixture.nativeElement.textContent).not.toContain('Events could not be loaded.');
    expect(fixture.nativeElement.textContent).toContain('Event 1');
    fixture.destroy();
  });
});

function eventRecord(overrides: Partial<AdminEvent> = {}): AdminEvent {
  return {
    id: 1,
    title: 'Event 1',
    location: 'Colombo',
    category: 'TECHNOLOGY',
    status: 'PUBLISHED',
    organizerName: 'Organizer One',
    organizerEmail: 'organizer@example.com',
    registeredCount: 7,
    capacity: 100,
    startDateTime: '2026-12-10T09:00:00',
    ...overrides,
  };
}

function eventsPage(
  number = 0,
  totalElements = 41,
  totalPages = 3,
  content: AdminEvent[] = [eventRecord()]
): AdminPage<AdminEvent> {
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

function expectEventsRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === EVENTS_URL);
}
