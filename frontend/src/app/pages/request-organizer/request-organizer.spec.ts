// Runtime validation coverage for organizer request submission states.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { RequestOrganizerComponent } from './request-organizer';

const session = {
  id: 21,
  fullName: 'Request Test User',
  email: 'request-test@example.com',
  role: 'USER',
  token: 'organizer-request-test-token',
  message: '',
};

describe('RequestOrganizerComponent', () => {
  beforeEach(async () => {
    sessionStorage.setItem('evently_session', JSON.stringify(session));
    await TestBed.configureTestingModule({
      imports: [RequestOrganizerComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem('evently_session');
    vi.restoreAllMocks();
  });

  it('clears loading and renders the submitted state after success', async () => {
    const fixture = await createLoggedInFixture();
    submitForm(fixture);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8084/api/organizer-requests').flush({
      id: 8,
      userId: session.id,
      userName: session.fullName,
      userEmail: session.email,
      organizationName: 'Test Organization',
      reason: 'We host local technology events.',
      status: 'PENDING',
      requestedAt: '2026-12-03T10:00:00',
      reviewedAt: null,
      reviewNotes: null,
    });

    await fixture.whenStable();

    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Organizer Request Pending Review'
    );
  });

  it('clears loading and displays the backend message after HTTP 409', async () => {
    const fixture = await createLoggedInFixture();
    const backendMessage =
      'You already have a pending organizer access request awaiting review';
    submitForm(fixture);
    submitForm(fixture);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8084/api/organizer-requests').flush(
      { success: false, status: 409, message: backendMessage },
      { status: 409, statusText: 'Conflict' }
    );

    await fixture.whenStable();

    const submitButton = fixture.nativeElement.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;
    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(submitButton.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(backendMessage);
  });

  it('clears loading and surfaces unexpected synchronous service errors', async () => {
    const fixture = await createLoggedInFixture();
    vi.spyOn(TestBed.inject(AuthService), 'submitOrganizerRequest').mockImplementation(
      () => {
        throw new Error('Unexpected organizer request failure');
      }
    );

    submitForm(fixture);
    await fixture.whenStable();

    const submitButton = fixture.nativeElement.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;
    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(submitButton.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Unexpected organizer request failure'
    );
  });
});

async function createLoggedInFixture() {
  const fixture = TestBed.createComponent(RequestOrganizerComponent);
  fixture.componentInstance.reason = 'We host local technology events.';
  fixture.componentInstance.organizationName = 'Test Organization';
  fixture.detectChanges();

  const http = TestBed.inject(HttpTestingController);
  http.expectOne('http://localhost:8084/api/auth/me').flush(session);
  http
    .expectOne('http://localhost:8084/api/organizer-requests/my-status')
    .flush(null);
  await fixture.whenStable();

  return fixture;
}

function submitForm(
  fixture: Awaited<ReturnType<typeof createLoggedInFixture>>
): void {
  const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
