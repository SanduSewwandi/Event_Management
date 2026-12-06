import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminPage, AdminRegistration } from '../../models/admin.model';

@Component({
  selector: 'app-admin-registrations',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Attendee administration</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Registration management</h2>
        <p class="mt-1 text-sm text-slate-500">Search registrations across events and review attendee and ticket details.</p>
      </header>
      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }
      <section class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_12rem_auto]">
        <input aria-label="Search registrations" [(ngModel)]="search" (keyup.enter)="applyFilters()"
          placeholder="Search attendee or event" class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
        <select aria-label="Filter by registration status" [(ngModel)]="status" (ngModelChange)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
          <option value="">All statuses</option><option value="CONFIRMED">Confirmed</option><option value="CANCELLED">Cancelled</option>
        </select>
        <button type="button" (click)="applyFilters()" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Search</button>
      </section>
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading) {
          <div class="p-6 text-sm text-slate-500" aria-live="polite">Loading registrations…</div>
        } @else if (errorMessage) {
          <div class="p-12 text-center text-sm text-slate-500">Registrations could not be loaded.</div>
        } @else if (!registrations.content.length) {
          <div class="p-12 text-center text-sm text-slate-500">No registrations match these filters.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[760px] text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th class="px-5 py-3">Attendee</th><th class="px-5 py-3">Event</th><th class="px-5 py-3">Tickets</th><th class="px-5 py-3">Status</th><th class="px-5 py-3">Registered</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (registration of registrations.content; track registration.id) {
                  <tr>
                    <td class="px-5 py-4"><p class="font-semibold text-slate-900">{{ registration.attendeeName }}</p><p class="text-xs text-slate-500">{{ registration.attendeeEmail }}</p></td>
                    <td class="px-5 py-4"><p class="font-medium text-slate-800">{{ registration.eventTitle }}</p><p class="text-xs text-slate-500">Event #{{ registration.eventId }}</p></td>
                    <td class="px-5 py-4">{{ registration.ticketCount }}</td>
                    <td class="px-5 py-4"><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{{ registration.status }}</span></td>
                    <td class="px-5 py-4 text-xs text-slate-500">{{ registration.registeredAt | date:'medium' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex items-center justify-between border-t border-slate-100 px-5 py-4">
            <p class="text-xs text-slate-500">{{ registrations.totalElements }} registrations · Page {{ registrations.number + 1 }} of {{ registrations.totalPages || 1 }}</p>
            <div class="flex gap-2">
              <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Previous</button>
              <button type="button" (click)="goToPage(page + 1)" [disabled]="registrations.last" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminRegistrationsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  registrations: AdminPage<AdminRegistration> = {
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 20, first: true, last: true,
  };
  search = '';
  status = '';
  page = 0;
  readonly size = 20;
  loading = true;
  errorMessage = '';

  ngOnInit(): void { this.load(); }
  applyFilters(): void { this.page = 0; this.load(); }
  goToPage(page: number): void { this.page = page; this.load(); }
  retry(): void { this.load(); }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.registrations = {
      content: [], totalElements: 0, totalPages: 0, number: this.page, size: this.size,
      first: this.page === 0, last: true,
    };
    this.changeDetector.markForCheck();
    this.adminApi.getRegistrations({ search: this.search, status: this.status, page: this.page, size: this.size }).subscribe({
      next: (data) => {
        this.registrations = data;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.loading = false;
        this.errorMessage = error.message;
        this.changeDetector.markForCheck();
      },
    });
  }
}
