import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiEvent } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { EventDetailsComponent } from './event-details';

const API = 'http://localhost:8084/api';
const apiEvent: ApiEvent = {
  id: 21,
  title: 'Event Details API Result',
  description: 'Full event details returned from the backend.',
  startDateTime: '2026-12-10T10:00:00',
  location: 'Venue Address',
  posterUrl: 'https://example.test/event-details.jpg',
  ticketPrice: 25,
  category: 'MUSIC',
  capacity: 100,
  availableSeats: 7,
  registeredCount: 93,
  organizerName: 'Organizer',
  status: 'PUBLISHED',
};

describe('EventDetailsComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '21' })) },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('fetches the selected ID even when a cached event exists and renders fresh availability', () => {
    const service = TestBed.inject(EventService);
    service.fetchEvents().subscribe();
    http.expectOne(`${API}/events`).flush([{ ...apiEvent, availableSeats: 99 }]);

    const fixture = TestBed.createComponent(EventDetailsComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/events/21`).flush(apiEvent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('7 spots available');
    expect(fixture.nativeElement.textContent).toContain('$25.00');
    expect(fixture.nativeElement.textContent).toContain('Venue Address');
    expect(fixture.nativeElement.querySelector('a[href="/events/21/register"]')).toBeTruthy();
  });

  it('shows sold-out state using the backend availability value', () => {
    const fixture = TestBed.createComponent(EventDetailsComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/events/21`).flush({ ...apiEvent, availableSeats: 0 });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Sold out');
    expect(fixture.nativeElement.querySelector('a[href="/events/21/register"]')).toBeNull();
  });

  it('shows a useful API error and retries the ID request', () => {
    const fixture = TestBed.createComponent(EventDetailsComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/events/21`).flush(
      { message: 'Event temporarily unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Event temporarily unavailable.');

    fixture.componentInstance.retryLoadEvent();
    http.expectOne(`${API}/events/21`).flush(apiEvent);
    fixture.detectChanges();
    expect(fixture.componentInstance.event?.id).toBe('21');
    expect(fixture.nativeElement.textContent).toContain('Event Details API Result');
  });
});
