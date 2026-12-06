import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminOrganizerRequestPage } from '../../../models/admin.model';
import { OrganizerRequestResponse } from '../../../models/auth.model';
import { AdminRequestsComponent } from './admin-requests';

const REQUESTS_URL = 'http://localhost:8084/api/admin/organizer-requests';

describe('AdminRequestsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminRequestsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders the page content and applies status and pagination parameters', async () => {
    const fixture = TestBed.createComponent(AdminRequestsComponent);
    fixture.detectChanges();

    const initialRequest = expectRequestsRequest(http);
    expect(initialRequest.request.params.get('status')).toBe('PENDING');
    expect(initialRequest.request.params.get('page')).toBe('0');
    expect(initialRequest.request.params.get('size')).toBe('20');
    initialRequest.flush(requestsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Applicant One');
    expect(fixture.nativeElement.textContent).toContain('41 requests');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 3');
    expect(fixture.componentInstance.isLoading).toBe(false);

    fixture.componentInstance.goToPage(1);
    const secondPage = expectRequestsRequest(http);
    expect(secondPage.request.params.get('page')).toBe('1');
    secondPage.flush(requestsPage(1));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Page 2 of 3');

    fixture.componentInstance.setFilter('APPROVED');
    const filtered = expectRequestsRequest(http);
    expect(filtered.request.params.get('status')).toBe('APPROVED');
    expect(filtered.request.params.get('page')).toBe('0');
    filtered.flush(requestsPage(0, 0, 0, []));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No requests found');
    fixture.destroy();
  });

  it('shows the empty state for a successful empty response', async () => {
    const fixture = TestBed.createComponent(AdminRequestsComponent);
    fixture.detectChanges();
    expectRequestsRequest(http).flush(requestsPage(0, 0, 0, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain(
      'No pending requests at this time'
    );
    expect(fixture.componentInstance.isLoading).toBe(false);
    fixture.destroy();
  });

  it('reports API errors and retries organizer-request loading', async () => {
    const fixture = TestBed.createComponent(AdminRequestsComponent);
    fixture.detectChanges();
    expectRequestsRequest(http).flush(
      { message: 'Organizer requests are unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Organizer requests are unavailable.');
    expect(fixture.nativeElement.textContent).toContain(
      'Organizer requests could not be loaded.'
    );
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectRequestsRequest(http).flush(requestsPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Applicant One');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('refreshes after approval and clears request state after a failed rejection', async () => {
    const fixture = TestBed.createComponent(AdminRequestsComponent);
    fixture.detectChanges();
    expectRequestsRequest(http).flush(requestsPage(0, 1, 1, [organizerRequest()]));
    await fixture.whenStable();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(window, 'prompt').mockReturnValue('Approved for event hosting');

    fixture.componentInstance.approveRequest(5);
    const approval = http.expectOne(`${REQUESTS_URL}/5/approve`);
    expect(approval.request.body).toEqual({ reviewNotes: 'Approved for event hosting' });
    approval.flush(organizerRequest({ status: 'APPROVED' }));
    expectRequestsRequest(http).flush(requestsPage(0, 0, 0, []));
    await fixture.whenStable();

    expect(fixture.componentInstance.savingRequestId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'User application approved! Role updated to ORGANIZER.'
    );
    expect(fixture.nativeElement.textContent).toContain('No pending requests at this time');

    fixture.componentInstance.rejectRequest(5);
    http.expectOne(`${REQUESTS_URL}/5/reject`).flush(
      { message: 'Rejection could not be saved.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingRequestId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Rejection could not be saved.');
    fixture.destroy();
  });
});

function organizerRequest(
  overrides: Partial<OrganizerRequestResponse> = {}
): OrganizerRequestResponse {
  return {
    id: 5,
    userId: 12,
    userName: 'Applicant One',
    userEmail: 'applicant@example.com',
    organizationName: 'One Org',
    reason: 'I want to host events.',
    status: 'PENDING',
    requestedAt: '2026-12-01T10:00:00',
    ...overrides,
  };
}

function requestsPage(
  number = 0,
  totalElements = 41,
  totalPages = 3,
  content: OrganizerRequestResponse[] = [organizerRequest()]
): AdminOrganizerRequestPage {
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

function expectRequestsRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === REQUESTS_URL);
}
