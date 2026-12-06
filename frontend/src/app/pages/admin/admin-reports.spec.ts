import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminContentReport, AdminPage } from '../../models/admin.model';
import { AdminReportsComponent } from './admin-reports';

const REPORTS_URL = 'http://localhost:8084/api/admin/reports';

describe('AdminReportsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminReportsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders paginated reports and applies search/status filters', async () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.componentInstance.search = 'spam report';
    fixture.componentInstance.status = 'PENDING';
    fixture.detectChanges();

    const request = expectReportsRequest(http);
    expect(request.request.params.get('search')).toBe('spam report');
    expect(request.request.params.get('status')).toBe('PENDING');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');
    request.flush(reportsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Event 17');
    expect(fixture.nativeElement.textContent).toContain('51 reports');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 3');
    expect(fixture.componentInstance.loading).toBe(false);

    fixture.componentInstance.goToPage(1);
    const nextPage = expectReportsRequest(http);
    expect(nextPage.request.params.get('page')).toBe('1');
    nextPage.flush(reportsPage(1));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Page 2 of 3');
    expect(fixture.componentInstance.reports.number).toBe(1);
    expect(fixture.componentInstance.reports.size).toBe(20);
    fixture.destroy();
  });

  it('shows an empty state for a successful response with no reports', async () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    expectReportsRequest(http).flush(reportsPage(0, 0, 0, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No reports match these filters.');
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('clears loading and retries after a report-list error', async () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    expectReportsRequest(http).flush(
      { message: 'Report data is unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Report data is unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Reports could not be loaded.');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectReportsRequest(http).flush(reportsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Event 17');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('refreshes after moderation and preserves the report on mutation failure', async () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    expectReportsRequest(http).flush(reportsPage(0, 1, 1, [reportRecord()]));
    await fixture.whenStable();
    vi.spyOn(window, 'prompt').mockReturnValue('Reviewed by admin');

    fixture.componentInstance.review(reportRecord(), 'REVIEWED');
    const review = http.expectOne(`${REPORTS_URL}/17/review`);
    expect(review.request.body).toEqual({ status: 'REVIEWED', notes: 'Reviewed by admin' });
    review.flush(reportRecord({ status: 'REVIEWED', reviewNotes: 'Reviewed by admin' }));
    expectReportsRequest(http).flush(
      reportsPage(0, 1, 1, [reportRecord({ status: 'REVIEWED', reviewNotes: 'Reviewed by admin' })])
    );
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Report #17 marked reviewed.');
    expect(fixture.componentInstance.savingId).toBeNull();

    fixture.componentInstance.review(reportRecord(), 'REJECTED');
    http.expectOne(`${REPORTS_URL}/17/review`).flush(
      { message: 'Moderation update failed.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Moderation update failed.');
    expect(fixture.nativeElement.textContent).not.toContain('Reports could not be loaded.');
    expect(fixture.nativeElement.textContent).toContain('Event 17');
    fixture.destroy();
  });
});

function reportRecord(
  overrides: Partial<AdminContentReport> = {}
): AdminContentReport {
  return {
    id: 17,
    targetType: 'EVENT',
    targetId: 31,
    targetName: 'Event 17',
    reporterId: 8,
    reporterName: 'Reporter One',
    reporterEmail: 'reporter@example.com',
    reason: 'Misleading event details',
    details: 'Details from the report',
    status: 'PENDING',
    reviewNotes: null,
    reviewerName: null,
    createdAt: '2026-12-01T10:00:00',
    reviewedAt: null,
    ...overrides,
  };
}

function reportsPage(
  number = 0,
  totalElements = 51,
  totalPages = 3,
  content: AdminContentReport[] = [reportRecord()]
): AdminPage<AdminContentReport> {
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

function expectReportsRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === REPORTS_URL);
}
