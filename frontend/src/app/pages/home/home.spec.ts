import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiEvent } from '../../models/event.model';
import { HomeComponent } from './home';

const API = 'http://localhost:8084/api';
const apiEvent: ApiEvent = {
  id: 8,
  title: 'Published API Gathering',
  description: 'Live event data',
  startDateTime: '2026-12-10T10:00:00',
  location: 'Main Hall',
  posterUrl: 'https://example.test/gathering.jpg',
  ticketPrice: 18.25,
  category: 'TECHNOLOGY',
  capacity: 40,
  availableSeats: 12,
  registeredCount: 28,
  organizerName: 'Real Organizer',
  status: 'PUBLISHED',
};

describe('HomeComponent event integration', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function createAndLoad(events: ApiEvent[]): ComponentFixture<HomeComponent> {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY', 'ART_AND_CULTURE'],
    });
    http.expectOne(`${API}/announcements`).flush([]);
    http.expectOne(`${API}/events`).flush(events);
    fixture.detectChanges();
    return fixture;
  }

  it('renders actual published events and finishes loading', () => {
    const fixture = createAndLoad([apiEvent]);
    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Published API Gathering');
    expect(fixture.nativeElement.textContent).toContain('$18.25');
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(
      'https://example.test/gathering.jpg',
    );
    expect(fixture.componentInstance.categories.map((category) => category.name)).toEqual([
      'All',
      'Technology',
      'Art & Culture',
    ]);
  });

  it('requests the selected category from the backend', () => {
    const fixture = createAndLoad([apiEvent]);

    fixture.componentInstance.onCategorySelect('Art & Culture');
    const request = http.expectOne(
      `${API}/events?category=ART_AND_CULTURE`,
    );
    request.flush([{ ...apiEvent, category: 'ART_AND_CULTURE', title: 'Art API Event' }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Art API Event');
    expect(fixture.componentInstance.loading).toBe(false);
  });

  it('shows a real empty state when the API returns no events', () => {
    const fixture = createAndLoad([]);
    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('No events found');
  });

  it('clears loading, shows API errors, and retries the event request', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/announcements`).flush([]);
    http.expectOne(`${API}/events`).flush(
      { message: 'Event service temporarily unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.error).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Event service temporarily unavailable.');

    fixture.componentInstance.loadEvents();
    http.expectOne(`${API}/events`).flush([apiEvent]);
    fixture.detectChanges();
    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Published API Gathering');
  });

  it('shows and retries announcement failures independently of event results', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/announcements`).flush(
      { message: 'Announcement API unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    http.expectOne(`${API}/events`).flush([apiEvent]);
    fixture.detectChanges();

    expect(fixture.componentInstance.announcementLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Announcement API unavailable.');
    fixture.componentInstance.loadAnnouncements();
    http.expectOne(`${API}/announcements`).flush([
      { id: 1, message: 'Actual announcement', createdAt: '2026-12-01T10:00:00' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Actual announcement');
  });
});
