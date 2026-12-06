import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../services/event.service';
import { AuthService } from '../../services/auth.service';
import { RegistrationApiService } from '../../services/registration-api.service';
import { ApiRegistrationResponse } from '../../models/event.model';

@Component({
  selector: 'app-my-registrations',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule],
  template: `
    <div class="min-h-screen bg-slate-50/60 pb-24">

      <!-- Header Section -->
      <div class="bg-white border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-2">
                <span>Attendee Portal</span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                My Event Registrations
              </h1>
              <p class="mt-1 text-sm text-slate-500">
                Manage your confirmed bookings, access virtual links, or cancel your registration if your schedule changes.
              </p>
            </div>

            <a
              routerLink="/"
              fragment="explore-events"
              class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm hover:shadow transition-all inline-flex items-center gap-2 self-start md:self-auto">
              <span>Browse More Events</span>
            </a>
          </div>
        </div>
      </div>

      <!-- Main Body -->
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">

        @if (successMessage) {
          <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <span>{{ successMessage }}</span>
            <button (click)="successMessage = ''">&times;</button>
          </div>
        }

        @if (errorMessage) {
          <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <span>{{ errorMessage }}</span>
            <button (click)="errorMessage = ''">&times;</button>
          </div>
        }

        @if (authService.isRegularUser()) {
          <section class="bg-white rounded-2xl border border-indigo-100 p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <h2 class="text-base font-bold text-slate-900">Claim a guest registration</h2>
              <p class="mt-1 text-xs text-slate-600 leading-relaxed">
                Enter the registration ID from your guest confirmation pass. We'll email a verification token to the address on that registration. Matching email addresses alone do not grant access.
              </p>
            </div>

            @if (claimRequestMessage) {
              <p class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800" role="status">
                {{ claimRequestMessage }}
              </p>
            }

            @if (claimError) {
              <p class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800" role="alert">
                {{ claimError }}
              </p>
            }

            <form (ngSubmit)="requestGuestClaim()" class="flex flex-col sm:flex-row gap-3">
              <div class="flex-1">
                <label for="claim-registration-id" class="block text-xs font-semibold text-slate-700 mb-1.5">
                  Registration ID
                </label>
                <input
                  id="claim-registration-id"
                  name="claimRegistrationReference"
                  type="text"
                  [(ngModel)]="claimRegistrationReference"
                  placeholder="EVT-REG-123"
                  autocomplete="off"
                  maxlength="40"
                  [disabled]="isRequestingClaim || isVerifyingClaim"
                  class="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none disabled:opacity-60" />
              </div>
              <button
                type="submit"
                [disabled]="isRequestingClaim || isVerifyingClaim"
                class="sm:self-end px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                {{ isRequestingClaim ? 'Requesting…' : 'Request Claim Email' }}
              </button>
            </form>

            @if (claimVerificationRequested) {
              <form (ngSubmit)="verifyGuestClaim()" class="pt-4 border-t border-slate-100 space-y-3">
                <div>
                  <label for="claim-verification-token" class="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email verification token
                  </label>
                  <input
                    id="claim-verification-token"
                    name="claimVerificationToken"
                    type="text"
                    [(ngModel)]="verificationToken"
                    placeholder="Paste the token from your email"
                    autocomplete="off"
                    maxlength="128"
                    [disabled]="isVerifyingClaim"
                    class="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none disabled:opacity-60" />
                  <p class="mt-1.5 text-[11px] text-slate-500">
                    The token is sent directly to the registration email, expires after 15 minutes, and is never saved in this browser.
                  </p>
                </div>
                <button
                  type="submit"
                  [disabled]="isVerifyingClaim || !verificationToken.trim()"
                  class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                  {{ isVerifyingClaim ? 'Verifying…' : 'Verify and Claim Registration' }}
                </button>
              </form>
            }
          </section>
        }

        @if (isLoading) {
          <div class="space-y-4">
            @for (i of [1, 2, 3]; track i) {
              <div class="bg-white p-6 rounded-2xl border border-slate-200 animate-pulse space-y-3">
                <div class="w-1/3 h-5 bg-slate-100 rounded"></div>
                <div class="w-1/2 h-4 bg-slate-100 rounded"></div>
              </div>
            }
          </div>
        } @else if (loadError) {
          <div class="bg-rose-50 rounded-3xl border border-rose-200 p-10 text-center">
            <h2 class="text-lg font-bold text-rose-900">Unable to load registrations</h2>
            <p role="alert" class="text-sm text-rose-700 mt-2">{{ loadError }}</p>
            <button type="button" (click)="loadRegistrations()" class="mt-5 px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm">
              Retry
            </button>
          </div>
        } @else if (registrations.length === 0) {
          <div class="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
            <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"></path>
              </svg>
            </div>
            <h3 class="text-base font-bold text-slate-800">You haven't registered for any events yet</h3>
            <p class="text-xs text-slate-500 max-w-sm mx-auto">
              Explore conferences, acoustic concerts, and developer workshops happening on Evently.
            </p>
            <a
              routerLink="/"
              fragment="explore-events"
              class="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs">
              Explore Events
            </a>
          </div>
        } @else {
          <div class="space-y-4">
            @for (reg of registrations; track reg.id) {
              <div class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-indigo-200 transition-all">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center gap-2">
                      <span
                        class="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        [class]="reg.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">
                        {{ reg.status }}
                      </span>
                      <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {{ reg.ticketCount || 1 }} {{ (reg.ticketCount || 1) === 1 ? 'Ticket' : 'Tickets' }}
                      </span>
                      <span class="text-xs text-slate-400">
                        Booked on {{ reg.registeredAt | date:'mediumDate' }}
                      </span>
                    </div>

                    <h2
                      class="text-base sm:text-lg font-bold text-slate-900 hover:text-indigo-600 cursor-pointer"
                      [routerLink]="['/events', reg.eventId]">
                      {{ reg.eventTitle }}
                    </h2>

                    <p class="text-xs text-slate-500">
                      Attendee: <strong class="text-slate-700">{{ reg.attendeeName }}</strong> ({{ reg.attendeeEmail }})
                    </p>
                  </div>

                  <div class="flex items-center gap-2 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <a
                      [routerLink]="['/events', reg.eventId]"
                      class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                      View Event
                    </a>

                    @if (reg.status === 'CONFIRMED') {
                      <button
                        type="button"
                        (click)="cancelBooking(reg.id, reg.eventTitle)"
                        [disabled]="cancellingIds.has(reg.id)"
                        class="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed">
                        {{ cancellingIds.has(reg.id) ? 'Cancelling…' : 'Cancel Registration' }}
                      </button>
                    }
                  </div>
                </div>
              </div>
            }
          </div>
        }

      </div>
    </div>
  `,
})
export class MyRegistrationsComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly registrationApi = inject(RegistrationApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly authService = inject(AuthService);

  registrations: ApiRegistrationResponse[] = [];
  isLoading = true;
  loadError = '';
  readonly cancellingIds = new Set<number>();
  successMessage = '';
  errorMessage = '';
  claimRegistrationReference = '';
  verificationToken = '';
  claimRequestMessage = '';
  claimError = '';
  claimVerificationRequested = false;
  isRequestingClaim = false;
  isVerifyingClaim = false;

  ngOnInit(): void {
    this.loadRegistrations();
  }

  loadRegistrations(): void {
    this.isLoading = true;
    this.loadError = '';
    this.changeDetector.markForCheck();
    this.eventService.getMyRegistrations().subscribe({
      next: (data) => {
        this.registrations = data;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        this.loadError = this.getRequestErrorMessage(err, 'Failed to load registrations.');
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  cancelBooking(id: number, title: string): void {
    if (confirm(`Are you sure you want to cancel your registration for "${title}"?`)) {
      this.cancellingIds.add(id);
      this.changeDetector.markForCheck();
      this.eventService.cancelRegistration(id).subscribe({
        next: () => {
          this.cancellingIds.delete(id);
          this.successMessage = `Registration for "${title}" has been cancelled.`;
          this.loadRegistrations();
        },
        error: (err) => {
          this.cancellingIds.delete(id);
          this.errorMessage = this.getRequestErrorMessage(err, 'Failed to cancel registration.');
          this.changeDetector.markForCheck();
        },
      });
    }
  }

  requestGuestClaim(): void {
    const registrationId = this.parseRegistrationId(this.claimRegistrationReference);
    this.claimError = '';
    this.claimRequestMessage = '';

    if (registrationId === null) {
      this.claimError = 'Enter a valid registration ID, such as EVT-REG-123.';
      return;
    }

    this.isRequestingClaim = true;
    this.registrationApi.requestGuestRegistrationClaim(registrationId).subscribe({
      next: () => {
        this.isRequestingClaim = false;
        this.claimVerificationRequested = true;
        this.verificationToken = '';
        this.claimRequestMessage =
          'If the registration is eligible and its email matches your account, a verification email has been sent to the address on the guest registration.';
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.isRequestingClaim = false;
        this.claimError = error.message || 'Unable to request a registration claim.';
        this.changeDetector.markForCheck();
      },
    });
  }

  verifyGuestClaim(): void {
    const token = this.verificationToken.trim();
    this.claimError = '';

    if (!token) {
      this.claimError = 'Enter the verification token from your email.';
      return;
    }

    this.isVerifyingClaim = true;
    this.registrationApi.verifyGuestRegistrationClaim(token).subscribe({
      next: () => {
        this.isVerifyingClaim = false;
        this.claimVerificationRequested = false;
        this.claimRegistrationReference = '';
        this.verificationToken = '';
        this.claimRequestMessage = '';
        this.successMessage = 'Guest registration claimed and added to your account.';
        this.errorMessage = '';
        this.loadRegistrations();
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.isVerifyingClaim = false;
        this.claimError = error.message || 'Unable to verify this registration claim.';
        this.changeDetector.markForCheck();
      },
    });
  }

  private parseRegistrationId(reference: string): number | null {
    const normalized = reference.trim().replace(/^EVT-REG-/i, '');
    if (!/^\d+$/.test(normalized)) {
      return null;
    }

    const id = Number(normalized);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  private getRequestErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
        return body.message;
      }
    }
    if (error instanceof Error && error.message) return error.message;
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 0) {
      return 'Cannot connect to the backend. Please try again.';
    }
    return fallback;
  }
}
