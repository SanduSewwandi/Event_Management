import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PaymentApiService } from '../../services/payment-api.service';
import { PaymentStatusResponse } from '../../models/payment.model';

@Component({
  selector: 'app-payment-result',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    <main class="min-h-screen bg-slate-50/60 px-4 py-12">
      <section class="mx-auto max-w-2xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-600">PayHere Checkout</p>
          <h1 class="mt-2 text-2xl font-extrabold text-slate-900">Payment status</h1>
          <p class="mt-2 text-sm text-slate-600">
            Returning from PayHere does not confirm payment. This page checks Evently's verified payment record.
          </p>
        </div>

        @if (loading) {
          <p role="status" class="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Checking the payment with Evently…</p>
        } @else if (requiresSignIn) {
          <div class="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>Sign in to view the verified payment status. Guest registrations must be claimed through email verification before payment details and tickets appear in your account.</p>
            @if (registrationId) {
              <p>Guest registration reference: <strong>EVT-REG-{{ registrationId }}</strong></p>
            }
            <a [routerLink]="['/login']" [queryParams]="{ returnUrl }"
              class="inline-flex rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">Sign in</a>
            @if (registrationId) {
              <a [routerLink]="['/login']" [queryParams]="{ returnUrl: claimReturnUrl }"
                class="ml-2 inline-flex rounded-lg border border-amber-300 px-4 py-2 font-semibold text-amber-900">
                Sign in to claim guest registration
              </a>
            }
          </div>
        } @else if (errorMessage) {
          <div role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {{ errorMessage }}
            <button type="button" class="ml-3 font-semibold underline" (click)="loadStatus()">Retry status check</button>
          </div>
        } @else if (payment) {
          <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="text-lg font-bold text-slate-900">{{ payment.eventTitle }}</h2>
              <span class="rounded-full px-3 py-1 text-xs font-bold"
                [class]="payment.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
                {{ payment.status }}
              </span>
            </div>
            <p class="text-sm text-slate-600">Total: <strong>{{ payment.currency }} {{ payment.amount | number:'1.2-2' }}</strong></p>
            <p class="text-sm text-slate-600">Registration: <strong>{{ payment.registrationStatus }}</strong></p>
            @if (payment.verifiedAt) {
              <p class="text-sm text-slate-600">Verified: {{ payment.verifiedAt | date:'medium' }}</p>
            }
            @if (payment.statusMessage) {
              <p class="text-sm text-slate-700">{{ payment.statusMessage }}</p>
            }
          </div>

          @if (payment.status === 'SUCCESS') {
            <div class="flex flex-wrap gap-3">
              <a routerLink="/my-registrations" class="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">My Registrations</a>
              <a routerLink="/my-tickets" class="rounded-xl border border-indigo-200 px-5 py-3 text-sm font-semibold text-indigo-700">My Tickets</a>
            </div>
          } @else if (payment.status === 'REVIEW_REQUIRED') {
            <p role="alert" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Payment was verified but could not be matched to an active reservation. Contact Evently support; no tickets were issued.
            </p>
          } @else if (payment.retryAllowed) {
            <a [routerLink]="['/events', payment.eventId, 'register']"
              class="inline-flex rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">
              Retry checkout
            </a>
          } @else if (payment.status === 'PENDING') {
            <p role="status" class="text-sm text-slate-600">Payment notification is still pending. This page will check again for up to two minutes.</p>
          } @else if (payment.status === 'EXPIRED') {
            <a [routerLink]="['/events', payment.eventId]"
              class="inline-flex rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">View event and book again</a>
          }
        } @else {
          <p role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            The payment reference is missing or invalid.
          </p>
        }
      </section>
    </main>
  `,
})
export class PaymentResultComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly auth = inject(AuthService);

  paymentId = '';
  registrationId: number | null = null;
  payment: PaymentStatusResponse | null = null;
  loading = false;
  requiresSignIn = false;
  errorMessage = '';
  private pollCount = 0;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  get returnUrl(): string {
    const query = new URLSearchParams({ paymentId: this.paymentId });
    if (this.registrationId) query.set('registrationId', String(this.registrationId));
    return `/payment/result?${query.toString()}`;
  }

  get claimReturnUrl(): string {
    return `/my-registrations?claimRegistration=${this.registrationId}`;
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.paymentId = params.get('paymentId') ?? '';
      const registrationId = Number(params.get('registrationId'));
      this.registrationId = Number.isSafeInteger(registrationId) && registrationId > 0
        ? registrationId
        : null;
      if (!this.paymentId) return;
      if (!this.auth.currentUser()) {
        this.requiresSignIn = true;
        return;
      }
      this.loadStatus();
    });
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
  }

  loadStatus(): void {
    if (!this.paymentId || !this.auth.currentUser()) {
      this.requiresSignIn = true;
      return;
    }
    this.loading = true;
    this.errorMessage = '';
    this.paymentApi.getStatus(this.paymentId).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.loading = false;
        const terminal = ['SUCCESS', 'FAILED', 'CANCELLED', 'CHARGEDBACK', 'EXPIRED', 'REVIEW_REQUIRED'];
        if (payment.status === 'PENDING' && this.pollCount < 40) {
          this.pollCount += 1;
          this.pollTimer = setTimeout(() => this.loadStatus(), 3000);
        } else if (payment.status === 'PENDING' && !terminal.includes(payment.status)) {
          this.errorMessage = 'Payment status is still pending. Retry the status check later.';
        }
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Unable to retrieve the verified payment status. Please retry.';
        this.changeDetector.markForCheck();
      },
    });
  }
}
