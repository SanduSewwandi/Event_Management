import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiEvent } from '../../../models/event.model';
import { CheckInResult, CheckInSummary, CheckedInTicket } from '../../../models/ticket.model';
import { EventService } from '../../../services/event.service';
import { TicketApiService } from '../../../services/ticket-api.service';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructorLike {
  new(options?: { formats: string[] }): BarcodeDetectorLike;
}

@Component({
  selector: 'app-organizer-check-in',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  template: `
    <main class="min-h-screen bg-slate-50/60 pb-20">
      <header class="border-b border-slate-200/80 bg-white">
        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <a routerLink="/organizer/events" class="text-xs font-semibold text-indigo-600 hover:text-indigo-800">← Back to events</a>
              <span class="mt-3 block text-xs font-semibold uppercase tracking-wide text-indigo-700">Organizer Workspace</span>
              <h1 class="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">Event Check-in</h1>
              @if (event) {
                <p class="mt-1 text-sm text-slate-500">{{ event.title }} · {{ event.startDateTime | date:'medium' }}</p>
              }
            </div>
            @if (organizerEvents.length > 0) {
              <div class="w-full sm:w-72">
                <label for="event-selector" class="block text-xs font-semibold text-slate-700 mb-1">Select event</label>
                <select
                  id="event-selector"
                  [ngModel]="eventId"
                  (ngModelChange)="selectEvent($event)"
                  class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none">
                  @for (opt of organizerEvents; track opt.id) {
                    <option [ngValue]="opt.id">{{ opt.title }}</option>
                  }
                </select>
              </div>
            } @else {
              <a routerLink="/organizer/check-in" class="text-xs font-semibold text-indigo-600 hover:text-indigo-800">Switch event</a>
            }
          </div>
        </div>
      </header>

      <section class="mx-auto grid max-w-7xl gap-6 px-4 pt-8 sm:px-6 lg:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
        <div class="space-y-5">
          @if (eventError) {
            <div class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">{{ eventError }}</div>
          }
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 class="text-lg font-bold text-slate-900">Scan a ticket</h2>
            <p class="mt-1 text-sm text-slate-500">Camera scanning uses browser QR detection where available. Manual ticket-code entry is always available.</p>
            <div class="mt-4 flex flex-wrap gap-3">
              @if (!cameraActive) {
                <button type="button" (click)="startCamera()" [disabled]="isCheckingIn" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Start camera</button>
              } @else {
                <button type="button" (click)="stopCamera()" class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Stop camera</button>
              }
            </div>
            <p class="mt-3 text-xs text-rose-700" role="alert">{{ cameraError }}</p>
            <video #videoElement [hidden]="!cameraActive" autoplay playsinline class="mt-4 max-h-80 w-full rounded-xl bg-slate-950"></video>
            <form (ngSubmit)="submitManualCode()" class="mt-5 space-y-2 border-t border-slate-100 pt-5">
              <label for="ticket-code" class="block text-xs font-semibold text-slate-700">Manual ticket code</label>
              <div class="flex flex-col gap-2 sm:flex-row">
                <input id="ticket-code" name="ticketCode" [(ngModel)]="manualCode" autocomplete="off" maxlength="128" class="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 font-mono text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="Enter or scan ticket code" />
                <button type="button" (click)="verifyManualCode()" [disabled]="isCheckingIn || !manualCode.trim()" class="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">Verify only</button>
                <button type="submit" [disabled]="isCheckingIn || !manualCode.trim()" class="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{{ isCheckingIn ? 'Checking…' : 'Validate ticket' }}</button>
              </div>
            </form>
          </div>

          @if (verificationResult) {
            <div class="rounded-2xl border p-5"
              [class]="verificationResult.accepted ? 'border-indigo-200 bg-indigo-50' : 'border-amber-200 bg-amber-50'"
              role="status">
              <h2 class="font-bold" [class]="verificationResult.accepted ? 'text-indigo-900' : 'text-amber-900'">{{ verificationResult.message }}</h2>
              <p class="mt-1 text-sm text-slate-700">Ticket #{{ verificationResult.ticketId }} · Status: {{ verificationResult.status }}</p>
              @if (verificationResult.attendeeName) {
                <p class="mt-1 text-sm text-slate-700">Attendee: <strong>{{ verificationResult.attendeeName }}</strong></p>
              }
              @if (verificationResult.checkedInAt) {
                <p class="mt-1 text-xs text-slate-600">Checked in at {{ verificationResult.checkedInAt | date:'medium' }}</p>
              }
              <div class="mt-3 flex flex-wrap gap-3">
                @if (verificationResult.accepted) {
                  <button type="button" (click)="confirmVerifiedCheckIn()" [disabled]="isCheckingIn" class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                    Confirm Check-in
                  </button>
                }
                <button type="button" (click)="allowRescan()" class="text-xs font-semibold text-indigo-700 underline">Clear</button>
              </div>
            </div>
          }

          @if (checkInError) {
            <div class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">{{ checkInError }}</div>
            <button type="button" (click)="retryCode()" class="text-xs font-semibold text-indigo-700 underline">Retry this code</button>
          }
          @if (result) {
            <div class="rounded-2xl border p-5"
              [class]="result.accepted ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'"
              role="status">
              <h2 class="font-bold" [class]="result.accepted ? 'text-emerald-900' : 'text-amber-900'">{{ result.message }}</h2>
              <p class="mt-1 text-sm text-slate-700">Ticket status: {{ result.status }}</p>
              @if (result.attendeeName) {
                <p class="mt-1 text-sm text-slate-700">Attendee: <strong>{{ result.attendeeName }}</strong></p>
              }
              @if (result.checkedInAt) {
                <p class="mt-1 text-xs text-slate-600">Checked in at {{ result.checkedInAt | date:'medium' }}</p>
              }
              <button type="button" (click)="allowRescan()" class="mt-3 text-xs font-semibold text-indigo-700 underline">Scan another ticket</button>
            </div>
          }
        </div>

        <aside class="space-y-5">
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div class="flex items-center justify-between">
              <h2 class="font-bold text-slate-900">Check-in progress</h2>
              <button type="button" (click)="reloadSummary()" class="text-xs font-semibold text-indigo-600">Refresh</button>
            </div>
            @if (summaryError) {
              <p class="mt-3 text-xs text-rose-700" role="alert">{{ summaryError }}</p>
            } @else if (summary) {
              <p class="mt-4 text-3xl font-extrabold text-indigo-700">{{ summary.checkedInCount }} <span class="text-base font-semibold text-slate-500">/ {{ summary.totalTickets }}</span></p>
              <p class="mt-1 text-sm text-slate-500">Checked in</p>
              <p class="mt-4 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">{{ summary.remainingCount }} attendee{{ summary.remainingCount === 1 ? '' : 's' }} remaining</p>
            } @else {
              <p class="mt-3 text-sm text-slate-500">Loading check-in totals…</p>
            }
          </section>
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div class="flex items-center justify-between">
              <h2 class="font-bold text-slate-900">Recently checked in</h2>
              <button type="button" (click)="refreshCheckIns()" class="text-xs font-semibold text-indigo-600">Refresh</button>
            </div>
            @if (checkInsError) {
              <p class="mt-3 text-xs text-rose-700" role="alert">{{ checkInsError }}</p>
            } @else if (checkedIns.length === 0) {
              <p class="mt-3 text-sm text-slate-500">No tickets have been checked in yet.</p>
            } @else {
              <ul class="mt-3 divide-y divide-slate-100">
                @for (attendee of checkedIns; track attendee.ticketId) {
                  <li class="py-3">
                    <p class="text-sm font-semibold text-slate-800">{{ attendee.attendeeName }}</p>
                    <p class="mt-1 text-xs text-slate-500">{{ attendee.checkedInAt | date:'short' }}</p>
                  </li>
                }
              </ul>
            }
          </section>
        </aside>
      </section>
    </main>
  `,
})
export class OrganizerCheckInComponent implements OnInit, OnDestroy {
  @ViewChild('videoElement') private videoElement?: ElementRef<HTMLVideoElement>;

  private readonly route = inject(ActivatedRoute);
  private readonly eventService = inject(EventService);
  private readonly ticketApi = inject(TicketApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  eventId = Number(this.route.snapshot.paramMap.get('id'));
  organizerEvents: ApiEvent[] = [];
  event: ApiEvent | null = null;
  summary: CheckInSummary | null = null;
  checkedIns: CheckedInTicket[] = [];
  eventError = '';
  summaryError = '';
  checkInsError = '';
  checkInError = '';
  cameraError = '';
  manualCode = '';
  result: CheckInResult | null = null;
  verificationResult: CheckInResult | null = null;
  isCheckingIn = false;
  cameraActive = false;

  private cameraStream: MediaStream | null = null;
  private detector: BarcodeDetectorLike | null = null;
  private animationFrame = 0;
  private detectionRunning = false;
  private lastSubmittedCode = '';

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    if (!rawId) {
      this.eventService.getOrganizerEvents().subscribe({
        next: (events) => {
          this.organizerEvents = events;
          if (events.length > 0) {
            this.selectEvent(events[0].id);
          } else {
            this.eventError = 'You do not have any events to check in yet.';
          }
          this.changeDetector.markForCheck();
        },
        error: (error: Error) => {
          this.eventError = error.message || 'Unable to load your events.';
          this.changeDetector.markForCheck();
        },
      });
      return;
    }
    if (!Number.isSafeInteger(this.eventId) || this.eventId < 1) {
      this.eventError = 'A valid event ID is required.';
      return;
    }
    this.loadSelectedEvent();
  }

  selectEvent(selectedId: number): void {
    if (!Number.isSafeInteger(selectedId) || selectedId < 1) return;
    this.eventId = selectedId;
    this.allowRescan();
    this.loadSelectedEvent();
  }

  private loadSelectedEvent(): void {
    this.eventError = '';
    this.eventService.getOrganizerEventById(this.eventId).subscribe({
      next: (event) => {
        this.event = event;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.eventError = error.message || 'Unable to load this event.';
        this.changeDetector.markForCheck();
      },
    });
    this.reloadSummary();
    this.loadCheckIns();
  }

  async startCamera(): Promise<void> {
    this.cameraError = '';
    const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructorLike }).BarcodeDetector;
    if (!Detector) {
      this.cameraError = 'QR camera scanning is not supported by this browser. Use manual ticket-code entry.';
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraError = 'Camera access is unavailable in this browser or page context. Use manual ticket-code entry.';
      return;
    }
    try {
      this.detector = new Detector({ formats: ['qr_code'] });
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      const video = this.videoElement?.nativeElement;
      if (!video) {
        throw new Error('The camera preview is unavailable.');
      }
      video.srcObject = this.cameraStream;
      await video.play();
      this.cameraActive = true;
      this.scanFrame();
    } catch (error) {
      this.stopCamera();
      const errorName = typeof error === 'object' && error !== null && 'name' in error
        ? error.name
        : '';
      this.cameraError = errorName === 'NotAllowedError' || errorName === 'SecurityError'
        ? 'Camera permission was denied. Allow camera access or enter the ticket code manually.'
        : error instanceof Error
          ? error.message
          : 'Unable to start the camera. Enter the ticket code manually.';
    }
    this.changeDetector.markForCheck();
  }

  stopCamera(): void {
    cancelAnimationFrame(this.animationFrame);
    this.cameraStream?.getTracks().forEach((track) => track.stop());
    this.cameraStream = null;
    this.detector = null;
    this.detectionRunning = false;
    this.cameraActive = false;
    const video = this.videoElement?.nativeElement;
    if (video) video.srcObject = null;
    this.changeDetector.markForCheck();
  }

  submitManualCode(): void {
    this.submitCode(this.manualCode);
  }

  verifyManualCode(): void {
    const token = this.manualCode.trim();
    if (!token || this.isCheckingIn) return;
    this.result = null;
    this.verificationResult = null;
    this.checkInError = '';
    this.isCheckingIn = true;
    this.ticketApi.verifyTicket(this.eventId, token).subscribe({
      next: (verification) => {
        this.verificationResult = verification;
        this.isCheckingIn = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.checkInError = this.readErrorMessage(error, 'Unable to verify this ticket.');
        this.isCheckingIn = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  confirmVerifiedCheckIn(): void {
    this.verificationResult = null;
    this.lastSubmittedCode = '';
    this.submitCode(this.manualCode);
  }

  allowRescan(): void {
    this.lastSubmittedCode = '';
    this.manualCode = '';
    this.result = null;
    this.verificationResult = null;
    this.checkInError = '';
  }

  retryCode(): void {
    this.lastSubmittedCode = '';
    this.result = null;
    this.checkInError = '';
    this.submitCode(this.manualCode);
  }

  reloadSummary(): void {
    if (!Number.isSafeInteger(this.eventId) || this.eventId < 1) return;
    this.summaryError = '';
    this.ticketApi.getCheckInSummary(this.eventId).subscribe({
      next: (summary) => {
        this.summary = summary;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.summaryError = error.message || 'Unable to load check-in totals.';
        this.changeDetector.markForCheck();
      },
    });
  }

  refreshCheckIns(): void {
    this.reloadSummary();
    this.loadCheckIns();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  private scanFrame(): void {
    if (!this.cameraActive || !this.detector || !this.videoElement?.nativeElement) return;
    const video = this.videoElement.nativeElement;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !this.detectionRunning) {
      this.detectionRunning = true;
      this.detector.detect(video)
        .then((codes) => {
          const value = codes[0]?.rawValue?.trim();
          if (value) this.submitCode(value);
        })
        .catch(() => {
          this.cameraError = 'Unable to read a QR code from the camera. You can enter its code manually.';
        })
        .finally(() => {
          this.detectionRunning = false;
          if (this.cameraActive) this.animationFrame = requestAnimationFrame(() => this.scanFrame());
          this.changeDetector.markForCheck();
        });
      return;
    }
    this.animationFrame = requestAnimationFrame(() => this.scanFrame());
  }

  private submitCode(value: string): void {
    const token = value.trim();
    if (!token || this.isCheckingIn || token === this.lastSubmittedCode) return;
    this.lastSubmittedCode = token;
    this.manualCode = token;
    this.result = null;
    this.checkInError = '';
    this.isCheckingIn = true;
    this.ticketApi.checkIn(this.eventId, token).subscribe({
      next: (result) => {
        this.result = result;
        this.isCheckingIn = false;
        this.reloadSummary();
        this.loadCheckIns();
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.checkInError = this.readErrorMessage(error, 'Unable to validate this ticket.');
        this.isCheckingIn = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private loadCheckIns(): void {
    this.checkInsError = '';
    this.ticketApi.getCheckIns(this.eventId).subscribe({
      next: (tickets) => {
        this.checkedIns = tickets;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.checkInsError = this.readErrorMessage(error, 'Unable to load checked-in attendees.');
        this.changeDetector.markForCheck();
      },
    });
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
        return body.message;
      }
    }
    return error instanceof Error && error.message ? error.message : fallback;
  }
}
