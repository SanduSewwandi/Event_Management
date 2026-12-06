import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminEvent, AdminEventStatus, AdminPage } from '../../models/admin.model';

@Component({
  selector: 'app-admin-events',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Content administration</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Event management</h2>
        <p class="mt-1 text-sm text-slate-500">Review events and record a reason for publishing or unpublishing.</p>
      </header>
      @if (notice) {
        <div role="status" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{{ notice }}</div>
      }
      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }
      <section class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_12rem_auto]">
        <input aria-label="Search events or organizers" [(ngModel)]="search" (keyup.enter)="applyFilters()"
          placeholder="Search events, locations, organizers"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
        <select aria-label="Filter by event status" [(ngModel)]="status" (ngModelChange)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
          <option value="">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="UNPUBLISHED">Unpublished</option>
          <option value="DRAFT">Draft</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <button type="button" (click)="applyFilters()" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Search</button>
      </section>
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading) {
          <div class="p-6 text-sm text-slate-500" aria-live="polite">Loading events…</div>
        } @else if (loadError) {
          <div class="p-12 text-center text-sm text-slate-500">Events could not be loaded.</div>
        } @else if (!events.content.length) {
          <div class="p-12 text-center text-sm text-slate-500">No events match these filters.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[850px] text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th class="px-5 py-3">Event</th><th class="px-5 py-3">Organizer</th><th class="px-5 py-3">Registrations</th><th class="px-5 py-3">Status</th><th class="px-5 py-3">Moderation</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (event of events.content; track event.id) {
                  <tr>
                    <td class="px-5 py-4">
                      <p class="font-semibold text-slate-900">{{ event.title }}</p>
                      <p class="text-xs text-slate-500">{{ event.location }} · {{ event.startDateTime | date:'mediumDate' }}</p>
                    </td>
                    <td class="px-5 py-4">
                      <p class="text-slate-800">{{ event.organizerName }}</p>
                      <p class="text-xs text-slate-500">{{ event.organizerEmail }}</p>
                    </td>
                    <td class="px-5 py-4 text-slate-700">{{ event.registeredCount }} / {{ event.capacity }}</td>
                    <td class="px-5 py-4"><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{{ event.status }}</span></td>
                    <td class="px-5 py-4">
                      @if (event.status === 'PUBLISHED' || event.status === 'UNPUBLISHED') {
                        <button type="button" [disabled]="savingId === event.id" (click)="togglePublished(event)"
                          class="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50">
                          {{ event.status === 'PUBLISHED' ? 'Unpublish' : 'Republish' }}
                        </button>
                      } @else { <span class="text-xs text-slate-400">No action available</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex items-center justify-between border-t border-slate-100 px-5 py-4">
            <p class="text-xs text-slate-500">{{ events.totalElements }} events · Page {{ events.number + 1 }} of {{ events.totalPages || 1 }}</p>
            <div class="flex gap-2">
              <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Previous</button>
              <button type="button" (click)="goToPage(page + 1)" [disabled]="events.last" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminEventsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  events: AdminPage<AdminEvent> = {
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 20, first: true, last: true,
  };
  search = '';
  status = '';
  page = 0;
  readonly size = 20;
  loading = true;
  savingId: number | null = null;
  errorMessage = '';
  loadError = false;
  notice = '';

  ngOnInit(): void { this.load(); }

  applyFilters(): void { this.page = 0; this.load(); }
  goToPage(page: number): void { this.page = page; this.load(); }
  retry(): void { this.load(); }

  togglePublished(event: AdminEvent): void {
    const status: AdminEventStatus = event.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED';
    const verb = status === 'UNPUBLISHED' ? 'unpublish' : 'republish';
    if (!window.confirm(`Are you sure you want to ${verb} "${event.title}"?`)) return;
    const reason = window.prompt(`Enter the reason to ${verb} this event:`)?.trim();
    if (!reason) return;
    this.savingId = event.id;
    this.errorMessage = '';
    this.notice = '';
    this.adminApi.updateEventStatus(event.id, status, reason).subscribe({
      next: () => {
        this.savingId = null;
        this.notice = `Event ${verb}ed successfully.`;
        this.changeDetector.markForCheck();
        this.load();
      },
      error: (error: Error) => {
        this.savingId = null;
        this.errorMessage = error.message;
        this.changeDetector.markForCheck();
      },
    });
  }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.loadError = false;
    this.events = {
      content: [], totalElements: 0, totalPages: 0, number: this.page, size: this.size,
      first: this.page === 0, last: true,
    };
    this.changeDetector.markForCheck();
    this.adminApi.getEvents({ search: this.search, status: this.status, page: this.page, size: this.size }).subscribe({
      next: (data) => {
        this.events = data;
        this.loading = false;
        this.loadError = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.loading = false;
        this.errorMessage = error.message;
        this.loadError = true;
        this.changeDetector.markForCheck();
      },
    });
  }
}
