import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminAnalytics } from '../../models/admin.model';
import { AdminAnalyticsComponent } from './admin-analytics';

const ANALYTICS_URL = 'http://localhost:8084/api/admin/analytics';

describe('AdminAnalyticsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminAnalyticsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders analytics and sends the selected date range', async () => {
    const fixture = TestBed.createComponent(AdminAnalyticsComponent);
    fixture.componentInstance.from = '2026-12-01';
    fixture.componentInstance.to = '2026-12-06';
    fixture.detectChanges();

    const request = expectAnalyticsRequest(http);
    expect(request.request.params.get('from')).toBe('2026-12-01');
    expect(request.request.params.get('to')).toBe('2026-12-06');
    request.flush(analyticsResponse());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('User growth');
    expect(fixture.nativeElement.textContent).toContain('Popular event');
    expect(fixture.nativeElement.textContent).toContain('Organizer One');
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('shows meaningful empty states when the analytics collections are empty', async () => {
    const fixture = TestBed.createComponent(AdminAnalyticsComponent);
    fixture.detectChanges();
    expectAnalyticsRequest(http).flush(analyticsResponse({
      userGrowth: [],
      eventCreation: [],
      registrationTrend: [],
      popularEvents: [],
      organizerActivity: [],
    }));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No user signups in this range.');
    expect(fixture.nativeElement.textContent).toContain('No events created in this range.');
    expect(fixture.nativeElement.textContent).toContain('No registrations in this range.');
    expect(fixture.nativeElement.textContent).toContain('No confirmed registrations in this range.');
    expect(fixture.nativeElement.textContent).toContain('No organizer activity in this range.');
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('ends loading and retries after an analytics read failure', async () => {
    const fixture = TestBed.createComponent(AdminAnalyticsComponent);
    fixture.detectChanges();
    expectAnalyticsRequest(http).flush(
      { message: 'Analytics are temporarily unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Analytics are temporarily unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Analytics could not be loaded.');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectAnalyticsRequest(http).flush(analyticsResponse());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Popular event');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('clears export state on failure and retries the export request', async () => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:evently-export'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const fixture = TestBed.createComponent(AdminAnalyticsComponent);
    fixture.detectChanges();
    expectAnalyticsRequest(http).flush(analyticsResponse());
    await fixture.whenStable();

    fixture.componentInstance.exportCsv();
    expect(fixture.componentInstance.exporting).toBe(true);
    http
      .expectOne((request) => request.url === `${ANALYTICS_URL}/export`)
      .error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(fixture.componentInstance.exporting).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'The administration service is unavailable.'
    );
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    http.expectOne((request) => request.url === `${ANALYTICS_URL}/export`).flush(
      new Blob(['day,count\n2026-12-06,1'], { type: 'text/csv' })
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.exporting).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });
});

function analyticsResponse(overrides: Partial<AdminAnalytics> = {}): AdminAnalytics {
  return {
    from: '2026-12-01',
    to: '2026-12-06',
    userGrowth: [{ day: '2026-12-02', count: 2 }],
    eventCreation: [{ day: '2026-12-03', count: 1 }],
    registrationTrend: [{ day: '2026-12-04', count: 4 }],
    popularEvents: [
      { eventId: 31, eventTitle: 'Popular event', registrations: 4, tickets: 7 },
    ],
    organizerActivity: [
      { organizerId: 4, organizerName: 'Organizer One', events: 2, registrations: 4 },
    ],
    ...overrides,
  };
}

function expectAnalyticsRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === ANALYTICS_URL);
}
