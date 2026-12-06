import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminDashboard } from '../../models/admin.model';
import { AdminDashboardComponent } from './admin-dashboard';

const DASHBOARD_URL = 'http://localhost:8084/api/admin/dashboard';

const dashboardResponse: AdminDashboard = {
  totalUsers: 24,
  activeUsers: 22,
  suspendedUsers: 2,
  totalOrganizers: 5,
  totalEvents: 12,
  publishedEvents: 9,
  unpublishedEvents: 3,
  totalRegistrations: 48,
  pendingOrganizerRequests: 2,
  recentActivity: [
    {
      id: 101,
      adminId: 1,
      adminName: 'Test Admin',
      actionType: 'APPROVE_REQUEST',
      targetType: 'ORGANIZER_REQUEST',
      targetId: 12,
      description: 'Approved an organizer request',
      reason: null,
      occurredAt: '2026-12-01T10:00:00',
    },
  ],
};

describe('AdminDashboardComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('renders dashboard statistics and activity from one successful request', async () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Loading dashboard data');
    const request = http.expectOne(DASHBOARD_URL);
    expect(request.request.method).toBe('GET');
    request.flush(dashboardResponse);

    await fixture.whenStable();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Total users');
    expect(text).toContain('24');
    expect(text).toContain('Total events');
    expect(text).toContain('12');
    expect(text).toContain('Total registrations');
    expect(text).toContain('48');
    expect(text).toContain('Pending organizer requests');
    expect(text).toContain('2');
    expect(text).toContain('Approved an organizer request');
    expect(text).not.toContain('Loading dashboard data');
  });

  it('shows zero-valued statistics and an activity empty state for an empty dashboard', async () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    const request = http.expectOne(DASHBOARD_URL);
    request.flush({
      ...dashboardResponse,
      totalUsers: 0,
      activeUsers: 0,
      suspendedUsers: 0,
      totalOrganizers: 0,
      totalEvents: 0,
      publishedEvents: 0,
      unpublishedEvents: 0,
      totalRegistrations: 0,
      pendingOrganizerRequests: 0,
      recentActivity: [],
    });

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Total users');
    expect(fixture.nativeElement.textContent).toMatch(/Total users\s+0/);
    expect(fixture.nativeElement.textContent).toContain('No administrative activity recorded yet.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows an empty state for a successful response with no body', async () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne(DASHBOARD_URL).flush(null, {
      status: 204,
      statusText: 'No Content',
    });

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No dashboard data available');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows API failures and retries successfully', async () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http
      .expectOne(DASHBOARD_URL)
      .flush(
        { message: 'Dashboard temporarily unavailable' },
        { status: 503, statusText: 'Service Unavailable' },
      );

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Dashboard temporarily unavailable');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();

    const retryButton = fixture.nativeElement.querySelector(
      '[role="alert"] button',
    ) as HTMLButtonElement;
    retryButton.click();
    fixture.detectChanges();

    http.expectOne(DASHBOARD_URL).flush(dashboardResponse);
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Approved an organizer request');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('ends loading and offers retry if the request times out', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    const request = http.expectOne(DASHBOARD_URL);

    await vi.advanceTimersByTimeAsync(15_000);
    fixture.detectChanges();

    expect(request.cancelled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Dashboard data took too long to load');
    expect(fixture.nativeElement.querySelector('[role="alert"] button')).not.toBeNull();
  });
});
