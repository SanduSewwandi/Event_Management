import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminPage, AdminPayment } from '../../models/admin.model';

@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">PayHere ledger</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Payment management</h2>
        <p class="mt-1 text-sm text-slate-500">
          Review verified PayHere payment attempts, linked registrations, and gateway status messages. Payments can only be confirmed by verified PayHere notifications.
        </p>
      </header>

      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }

      <section class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1fr_11rem_10rem_10rem_auto]">
        <input
          aria-label="Search payments"
          [(ngModel)]="search"
          (keyup.enter)="applyFilters()"
          placeholder="Search order ID or event"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <select
          aria-label="Filter by payment status"
          [(ngModel)]="status"
          (ngModelChange)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILED">Failed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
          <option value="CHARGEDBACK">Chargedback</option>
          <option value="REVIEW_REQUIRED">Review required</option>
        </select>
        <input
          type="date"
          aria-label="From date"
          [(ngModel)]="from"
          (change)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <input
          type="date"
          aria-label="To date"
          [(ngModel)]="to"
          (change)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <button
          type="button"
          (click)="applyFilters()"
          class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">
          Search
        </button>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading) {
          <div class="p-6 text-sm text-slate-500" aria-live="polite">Loading payments…</div>
        } @else if (errorMessage) {
          <div class="p-12 text-center text-sm text-slate-500">Payments could not be loaded.</div>
        } @else if (!payments.content.length) {
          <div class="p-12 text-center text-sm text-slate-500">No payment records match these filters.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[920px] text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th class="px-5 py-3">Order &amp; Reference</th>
                  <th class="px-5 py-3">Event &amp; Registration</th>
                  <th class="px-5 py-3">Amount</th>
                  <th class="px-5 py-3">Status</th>
                  <th class="px-5 py-3">Gateway Details</th>
                  <th class="px-5 py-3">Timestamps</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (payment of payments.content; track payment.id) {
                  <tr>
                    <td class="px-5 py-4 align-top">
                      <p class="font-mono text-xs font-semibold text-slate-900">{{ payment.merchantOrderId }}</p>
                      <p class="mt-0.5 text-xs text-slate-500">Ref: {{ payment.paymentId }}</p>
                      @if (payment.payherePaymentId) {
                        <p class="mt-0.5 text-xs text-slate-500">PayHere ID: {{ payment.payherePaymentId }}</p>
                      }
                    </td>
                    <td class="px-5 py-4 align-top">
                      <p class="font-medium text-slate-900">{{ payment.eventTitle }}</p>
                      <p class="text-xs text-slate-500">
                        Event #{{ payment.eventId }} · Reg #{{ payment.registrationId }} ({{ payment.registrationStatus }})
                      </p>
                      <p class="mt-0.5 text-xs text-slate-500">{{ payment.attendeeName }} · {{ payment.attendeeEmail }}</p>
                    </td>
                    <td class="px-5 py-4 align-top font-semibold text-slate-900">
                      {{ payment.currency }} {{ payment.amount | number:'1.2-2' }}
                    </td>
                    <td class="px-5 py-4 align-top">
                      <span
                        class="rounded-full px-2.5 py-1 text-xs font-semibold"
                        [class]="statusBadgeClass(payment.status)">
                        {{ payment.status }}
                      </span>
                    </td>
                    <td class="px-5 py-4 align-top text-xs text-slate-600">
                      @if (payment.paymentMethod) {
                        <p class="font-medium text-slate-700">{{ payment.paymentMethod }}</p>
                      }
                      <p class="mt-0.5">{{ payment.statusMessage || '—' }}</p>
                    </td>
                    <td class="px-5 py-4 align-top text-xs text-slate-500">
                      <p>Created: {{ payment.createdAt | date:'medium' }}</p>
                      @if (payment.verifiedAt) {
                        <p class="mt-0.5 text-emerald-700">Verified: {{ payment.verifiedAt | date:'medium' }}</p>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex items-center justify-between border-t border-slate-100 px-5 py-4">
            <p class="text-xs text-slate-500">
              {{ payments.totalElements }} payments · Page {{ payments.number + 1 }} of {{ payments.totalPages || 1 }}
            </p>
            <div class="flex gap-2">
              <button
                type="button"
                (click)="goToPage(page - 1)"
                [disabled]="page === 0"
                class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">
                Previous
              </button>
              <button
                type="button"
                (click)="goToPage(page + 1)"
                [disabled]="payments.last"
                class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminPaymentsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  payments: AdminPage<AdminPayment> = {
    content: [],
    totalElements: 0,
    totalPages: 0,
    number: 0,
    size: 20,
    first: true,
    last: true,
  };

  search = '';
  status = '';
  from = '';
  to = '';
  page = 0;
  readonly size = 20;
  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.load();
  }

  applyFilters(): void {
    this.page = 0;
    this.load();
  }

  goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  retry(): void {
    this.load();
  }

  statusBadgeClass(status: AdminPayment['status']): string {
    switch (status) {
      case 'SUCCESS':
        return 'bg-emerald-100 text-emerald-800';
      case 'PENDING':
        return 'bg-amber-100 text-amber-800';
      case 'FAILED':
      case 'CHARGEDBACK':
        return 'bg-rose-100 text-rose-800';
      case 'REVIEW_REQUIRED':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.adminApi
      .getPayments({
        search: this.search,
        status: this.status,
        from: this.from,
        to: this.to,
        page: this.page,
        size: this.size,
      })
      .subscribe({
        next: (payments) => {
          this.payments = payments;
          this.loading = false;
          this.changeDetector.markForCheck();
        },
        error: (err: Error) => {
          this.errorMessage = err.message || 'Failed to load payments.';
          this.loading = false;
          this.changeDetector.markForCheck();
        },
      });
  }
}
