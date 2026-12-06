import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { OrganizerRequestResponse } from '../../models/auth.model';
import { defer, finalize } from 'rxjs';

@Component({
  selector: 'app-request-organizer',
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-indigo-50/50 via-white to-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div class="max-w-2xl mx-auto">

        <!-- Navigation Back -->
        <div class="mb-6">
          <a
            routerLink="/"
            class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors group">
            <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
            </svg>
            <span>Back to Home</span>
          </a>
        </div>

        <!-- Main Card -->
        <div class="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-indigo-950/5 p-8 sm:p-10">

          <!-- Header -->
          <div class="text-center mb-8">
            <div class="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto mb-4 shadow-xs">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"></path>
              </svg>
            </div>
            <h1 class="text-3xl font-extrabold text-slate-900 tracking-tight">Become an Event Organizer</h1>
            <p class="mt-2 text-sm text-slate-500 max-w-md mx-auto">
              Host conferences, live meetups, and workshops on Evently. Submit your details for administrative review.
            </p>
          </div>

          <!-- Already Organizer State -->
          @if (authService.isOrganizer()) {
            <div class="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <div class="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-600">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <h2 class="text-base font-bold text-emerald-900">You already have Organizer privileges!</h2>
              <p class="text-xs text-emerald-700 leading-relaxed">
                You can create events, manage attendees, and access the Organizer Dashboard anytime.
              </p>
              <div class="pt-2 flex justify-center gap-3">
                <a
                  routerLink="/organizer/dashboard"
                  class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs">
                  Go to Dashboard
                </a>
                <a
                  routerLink="/organizer/events/create"
                  class="px-5 py-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold">
                  Create an Event
                </a>
              </div>
            </div>
          } @else if (existingRequest && existingRequest.status === 'PENDING') {
            <!-- Pending Request State -->
            <div class="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
              <div class="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mx-auto text-amber-600">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
              </div>
              <h2 class="text-base font-bold text-amber-900">Organizer Request Pending Review</h2>
              <p class="text-xs text-amber-800 leading-relaxed max-w-md mx-auto">
                Your application submitted on <strong>{{ existingRequest.requestedAt | date:'mediumDate' }}</strong> is currently in the review queue. An administrator will verify your profile shortly.
              </p>
              <div class="pt-2">
                <button
                  type="button"
                  (click)="checkStatus()"
                  [disabled]="isCheckingStatus"
                  class="px-4 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-900 text-xs font-semibold transition-colors disabled:opacity-50">
                  {{ isCheckingStatus ? 'Refreshing...' : 'Refresh Status' }}
                </button>
              </div>
            </div>
          } @else {
            <!-- Application Form -->
            @if (serverError) {
              <div class="mb-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                <svg class="w-4 h-4 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <span>{{ serverError }}</span>
              </div>
            }

            @if (submittedSuccess) {
              <div class="p-6 rounded-2xl bg-indigo-50 border border-indigo-200 text-center space-y-3">
                <div class="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center mx-auto text-indigo-600">
                  <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <h2 class="text-base font-bold text-indigo-900">Application Submitted Successfully!</h2>
                <p class="text-xs text-indigo-700 leading-relaxed">
                  Thank you! Our administrators have received your organizer request and will review it shortly.
                </p>
              </div>
            } @else {
              <form (ngSubmit)="onSubmit()" class="space-y-5">
                <div>
                  <label for="orgName" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Organization / Brand Name <span class="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    id="orgName"
                    name="organizationName"
                    [(ngModel)]="organizationName"
                    placeholder="e.g. Austin Developer Circle, Jazz Foundation"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>

                <div>
                  <label for="reason" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Why do you want to organize events? <span class="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="reason"
                    name="reason"
                    rows="4"
                    [(ngModel)]="reason"
                    required
                    placeholder="Describe what kind of events, meetups, or workshops you plan to publish on Evently..."
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all"></textarea>
                  <p class="mt-1 text-xs text-slate-400">Brief summary helping our team verify your application.</p>
                </div>

                <div class="pt-2">
                  <button
                    type="submit"
                    [disabled]="isLoading || !reason.trim()"
                    class="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                    @if (isLoading) {
                      <svg class="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                      <span>Submitting Request...</span>
                    } @else {
                      <span>Submit Organizer Request</span>
                    }
                  </button>
                </div>
              </form>
            }
          }

        </div>
      </div>
    </div>
  `,
})
export class RequestOrganizerComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);

  organizationName = '';
  reason = '';
  isLoading = false;
  isCheckingStatus = false;
  submittedSuccess = false;
  serverError = '';
  existingRequest: OrganizerRequestResponse | null = null;

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.checkStatus();
  }

  checkStatus(): void {
    this.isCheckingStatus = true;
    this.authService.refreshCurrentUser().subscribe({
      next: () => {
        this.authService.getMyOrganizerRequestStatus().subscribe({
          next: (res) => {
            this.existingRequest = res;
            this.isCheckingStatus = false;
          },
          error: () => {
            this.isCheckingStatus = false;
          },
        });
      },
      error: () => {
        this.isCheckingStatus = false;
      },
    });
  }

  onSubmit(): void {
    if (this.isLoading || !this.reason.trim()) return;

    this.isLoading = true;
    this.serverError = '';

    defer(() =>
      this.authService.submitOrganizerRequest({
        organizationName: this.organizationName.trim(),
        reason: this.reason.trim(),
      })
    )
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (res) => {
          this.submittedSuccess = true;
          this.existingRequest = res;
        },
        error: (error: unknown) => {
          this.serverError = this.getErrorMessage(error);
        },
      });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (typeof error === 'string' && error) {
      return error;
    }
    if (typeof error === 'object' && error !== null) {
      if ('error' in error && typeof error.error === 'string' && error.error) {
        return error.error;
      }
      if ('error' in error && typeof error.error === 'object' && error.error !== null) {
        if ('message' in error.error && typeof error.error.message === 'string') {
          return error.error.message;
        }
        if ('detail' in error.error && typeof error.error.detail === 'string') {
          return error.error.detail;
        }
      }
      if ('message' in error && typeof error.message === 'string' && error.message) {
        return error.message;
      }
      if ('detail' in error && typeof error.detail === 'string' && error.detail) {
        return error.detail;
      }
    }
    return 'An unexpected error occurred. Please try again.';
  }
}
