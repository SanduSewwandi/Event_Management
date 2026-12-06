import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiEvent } from '../models/event.model';
import { EventService } from './event.service';

const EVENTS_URL = 'http://localhost:8084/api/events';

const apiEvent: ApiEvent = {
  id: 17,
  title: 'Real API Event',
  description: 'Returned from the backend',
  startDateTime: '2026-12-10T10:00:00',
  endDateTime: '2026-12-10T12:00:00',
  location: 'Event Hall',
  posterUrl: 'https://example.test/event.jpg',
  ticketPrice: 12.5,
  category: 'ART_AND_CULTURE',
  capacity: 30,
  availableSeats: 8,
  registeredCount: 22,
  organizerName: 'Event Organizer',
  status: 'PUBLISHED',
};

describe('EventService public API', () => {
  let service: EventService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EventService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps actual event fields, including price and availability', () => {
    service.fetchEvents().subscribe((events) => {
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        id: '17',
        title: 'Real API Event',
        description: 'Returned from the backend',
        imageUrl: 'https://example.test/event.jpg',
        price: '$12.50',
        ticketPrice: 12.5,
        availableSeats: 8,
      });
    });

    http.expectOne(EVENTS_URL).flush([apiEvent]);
  });

  it('uses the public category filter supported by the backend', () => {
    service.fetchEvents('Art & Culture').subscribe((events) => {
      expect(events[0].category).toBe('Art & Culture');
    });

    const request = http.expectOne(`${EVENTS_URL}?category=ART_AND_CULTURE`);
    expect(request.request.method).toBe('GET');
    request.flush([apiEvent]);
  });

  it('returns an empty result without creating fallback events', () => {
    service.fetchEvents().subscribe((events) => expect(events).toEqual([]));
    http.expectOne(EVENTS_URL).flush([]);
    expect(service.getEvents()).toEqual([]);
  });

  it('keeps an unset backend price unset instead of claiming the event is free', () => {
    service.fetchEvents().subscribe((events) => {
      expect(events[0].price).toBe('Price not set');
    });
    http.expectOne(EVENTS_URL).flush([{ ...apiEvent, ticketPrice: null }]);
  });

  it('propagates event-detail API failures so the page can show retry state', () => {
    let receivedError: unknown;
    service.fetchEventById(17).subscribe({ error: (error) => (receivedError = error) });
    http.expectOne(`${EVENTS_URL}/17`).flush(
      { message: 'Event not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    expect(receivedError).toBeTruthy();
  });
});
