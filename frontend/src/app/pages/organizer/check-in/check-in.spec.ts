import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizerCheckInComponent } from './check-in';

const EVENT_URL = 'http://localhost:8084/api/organizer/events/44';
const SUMMARY_URL = `${EVENT_URL}/check-in-summary`;
const CHECK_INS_URL = `${EVENT_URL}/check-ins`;
const CHECK_IN_URL = `${EVENT_URL}/check-in`;

describe('OrganizerCheckInComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrganizerCheckInComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '44' } } } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    delete (window as Window & { BarcodeDetector?: unknown }).BarcodeDetector;
  });

  function createAndLoad() {
    const fixture = TestBed.createComponent(OrganizerCheckInComponent);
    fixture.detectChanges();
    http.expectOne(EVENT_URL).flush({
      id: 44,
      title: 'Organizer event',
      description: '',
      startDateTime: '2026-12-10T10:00:00',
      location: 'Venue',
      category: 'TECHNOLOGY',
      capacity: 10,
      status: 'PUBLISHED',
    });
    http.expectOne(SUMMARY_URL).flush({ totalTickets: 2, checkedInCount: 0, remainingCount: 2 });
    http.expectOne(CHECK_INS_URL).flush([]);
    fixture.detectChanges();
    return fixture;
  }

  it('reports camera permission failure and provides manual fallback', async () => {
    const cameraDetector = class {
      detect() {
        return Promise.resolve([]);
      }
    };
    Object.defineProperty(window, 'BarcodeDetector', {
      configurable: true,
      value: cameraDetector,
    });
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const fixture = createAndLoad();
    await fixture.componentInstance.startCamera();
    fixture.detectChanges();

    expect(fixture.componentInstance.cameraError).toContain('permission was denied');
    expect(fixture.nativeElement.textContent).toContain('Manual ticket code');
    expect(getUserMedia).toHaveBeenCalledOnce();
  });

  it('stops active camera tracks when the scanner is destroyed', async () => {
    Object.defineProperty(window, 'BarcodeDetector', {
      configurable: true,
      value: class {
        detect() {
          return Promise.resolve([]);
        }
      },
    });
    const stopTrack = vi.fn();
    const stream = { getTracks: () => [{ stop: stopTrack }] };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const fixture = createAndLoad();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    vi.spyOn(video, 'play').mockResolvedValue();
    await fixture.componentInstance.startCamera();
    expect(fixture.componentInstance.cameraActive).toBe(true);

    fixture.componentInstance.ngOnDestroy();

    expect(stopTrack).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.cameraActive).toBe(false);
  });

  it('submits the manual code once and shows the successful attendee result', () => {
    const fixture = createAndLoad();
    fixture.componentInstance.manualCode = 'opaque-qr-payload';
    fixture.componentInstance.submitManualCode();
    fixture.componentInstance.submitManualCode();

    const request = http.expectOne(CHECK_IN_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ token: 'opaque-qr-payload' });
    request.flush({
      ticketId: 501,
      eventTitle: 'Organizer event',
      attendeeName: 'Attendee One',
      status: 'CHECKED_IN',
      accepted: true,
      message: 'Ticket checked in successfully.',
      checkedInAt: '2026-12-10T10:15:00',
    });
    http.expectOne(SUMMARY_URL).flush({ totalTickets: 2, checkedInCount: 1, remainingCount: 1 });
    http.expectOne(CHECK_INS_URL).flush([{
      ticketId: 501,
      attendeeName: 'Attendee One',
      checkedInAt: '2026-12-10T10:15:00',
    }]);
    fixture.componentInstance.submitManualCode();
    http.expectNone(CHECK_IN_URL);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ticket checked in successfully.');
    expect(fixture.nativeElement.textContent).toContain('Attendee One');
    expect(fixture.nativeElement.textContent).toContain('1 attendee remaining');
  });

  it('shows a structured failure response for invalid codes', () => {
    const fixture = createAndLoad();
    fixture.componentInstance.manualCode = 'forged-code';
    fixture.componentInstance.submitManualCode();
    http.expectOne(CHECK_IN_URL).flush(
      { message: 'Ticket not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ticket not found.');
    const retry = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes('Retry this code'));
    retry?.click();
    const retryRequest = http.expectOne(CHECK_IN_URL);
    expect(retryRequest.request.body).toEqual({ token: 'forged-code' });
    retryRequest.flush(
      { message: 'Ticket not found.' },
      { status: 404, statusText: 'Not Found' },
    );
  });

  it('verifies a ticket first and confirms check-in when accepted', () => {
    const fixture = createAndLoad();
    fixture.componentInstance.manualCode = 'valid-token-123';
    fixture.componentInstance.verifyManualCode();

    const verifyReq = http.expectOne(`${EVENT_URL}/verify-ticket`);
    expect(verifyReq.request.method).toBe('POST');
    expect(verifyReq.request.body).toEqual({ token: 'valid-token-123' });
    verifyReq.flush({
      ticketId: 501,
      eventTitle: 'Organizer event',
      attendeeName: 'Attendee Two',
      status: 'ACTIVE',
      accepted: true,
      message: 'Valid ticket. Ready for check-in.',
      checkedInAt: null,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Valid ticket. Ready for check-in.');
    expect(fixture.nativeElement.textContent).toContain('Attendee Two');

    const confirmBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((b) => b.textContent?.includes('Confirm Check-in'));
    confirmBtn?.click();

    const checkInReq = http.expectOne(CHECK_IN_URL);
    expect(checkInReq.request.body).toEqual({ token: 'valid-token-123' });
    checkInReq.flush({
      ticketId: 501,
      eventTitle: 'Organizer event',
      attendeeName: 'Attendee Two',
      status: 'CHECKED_IN',
      accepted: true,
      message: 'Ticket checked in successfully.',
      checkedInAt: '2026-12-10T10:20:00',
    });
    http.expectOne(SUMMARY_URL).flush({ totalTickets: 2, checkedInCount: 1, remainingCount: 1 });
    http.expectOne(CHECK_INS_URL).flush([{
      ticketId: 501,
      attendeeName: 'Attendee Two',
      checkedInAt: '2026-12-10T10:20:00',
    }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ticket checked in successfully.');
  });
});
