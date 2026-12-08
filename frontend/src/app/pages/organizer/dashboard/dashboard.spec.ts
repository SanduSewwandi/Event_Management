import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OrganizerDashboardStats } from '../../../models/event.model';
import { OrganizerDashboardComponent } from './dashboard';

const STATS_URL = 'http://localhost:8084/api/organizer/stats';

const statsResponse: OrganizerDashboardStats = {
  totalEvents: 1,
  publishedEvents: 1,
  draftEvents: 0,
  totalRegistrations: 4,
  recentEvents: [
    {
      id: 8,
      title: 'Organizer event',
      description: 'Live event data',
      startDateTime: '2026-12-10T10:00:00',
      location: 'Event venue',
      category: 'TECHNOLOGY',
      capacity: 10,
      status: 'PUBLISHED',
      registeredCount: 4,
      availableSeats: 6,
    },
  ],
};

describe('OrganizerDashboardComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OrganizerDashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads real statistics, ignores duplicate loads, and offers retry on failure', async () => {
    const fixture = TestBed.createComponent(OrganizerDashboardComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoading).toBe(true);
    const request = http.expectOne(STATS_URL);
    fixture.componentInstance.loadStats();
    http.expectNone(STATS_URL);
    request.flush(
      { message: 'Statistics temporarily unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Statistics temporarily unavailable');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    http.expectOne(STATS_URL).flush(statsResponse);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Events organized by you');
    expect(fixture.nativeElement.textContent).toContain('4 / 10');
    expect(fixture.nativeElement.textContent).toContain('6 seats open');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
