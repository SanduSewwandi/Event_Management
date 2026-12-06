import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminDashboard } from '../../models/admin.model';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Platform overview</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Admin dashboard</h2>
        <p class="mt-1 text-sm text-slate-500">
          Live operational totals and recent administrative activity.
        </p>
      </header>

      @if (loading()) {
        <section role="status" aria-label="Loading dashboard data" aria-live="polite">
          <span class="sr-only">Loading dashboard data</span>
          <div aria-hidden="true" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            @for (card of [1, 2, 3, 4, 5, 6, 7, 8]; track card) {
              <div class="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
            }
          </div>
        </section>
      } @else if (errorMessage()) {
        <div
          role="alert"
          class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <p>{{ errorMessage() }}</p>
          <button type="button" class="mt-2 font-semibold underline" (click)="load()">Retry</button>
        </div>
      } @else if (data(); as dashboard) {
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          @for (metric of metrics(); track metric.label) {
            <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p class="text-sm font-medium text-slate-500">{{ metric.label }}</p>
              <p class="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                {{ metric.value }}
              </p>
              <p class="mt-1 text-xs text-slate-500">{{ metric.note }}</p>
            </article>
          }
        </div>

        <section class="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 class="font-semibold text-slate-900">Recent platform activity</h3>
              <p class="mt-1 text-xs text-slate-500">Recorded administrative actions</p>
            </div>
            <a
              routerLink="/admin/audit-logs"
              class="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
            >
              View audit log
            </a>
          </div>
          @if (dashboard.recentActivity.length) {
            <ul class="divide-y divide-slate-100">
              @for (activity of dashboard.recentActivity; track activity.id) {
                <li
                  class="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div>
                    <p class="text-sm font-medium text-slate-800">{{ activity.description }}</p>
                    <p class="mt-1 text-xs text-slate-500">
                      {{ activity.adminName }} · {{ activity.targetType }}
                      @if (activity.targetId) {
                        #{{ activity.targetId }}
                      }
                    </p>
                    @if (activity.reason) {
                      <p class="mt-1 text-xs text-slate-500">Reason: {{ activity.reason }}</p>
                    }
                  </div>
                  <time class="shrink-0 text-xs text-slate-400">{{
                    activity.occurredAt | date: 'medium'
                  }}</time>
                </li>
              }
            </ul>
          } @else {
            <p class="px-5 py-8 text-center text-sm text-slate-500">
              No administrative activity recorded yet.
            </p>
          }
        </section>
      } @else {
        <section
          role="status"
          class="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        >
          <h3 class="font-semibold text-slate-900">No dashboard data available</h3>
          <p class="mt-2 text-sm text-slate-500">The server returned an empty dashboard summary.</p>
          <button
            type="button"
            class="mt-4 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
            (click)="load()"
          >
            Retry
          </button>
        </section>
      }
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);

  readonly data = signal<AdminDashboard | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly metrics = computed(() => {
    const data = this.data();
    if (!data) return [];
    return [
      { label: 'Total users', value: data.totalUsers, note: `${data.activeUsers} active` },
      { label: 'Organizers', value: data.totalOrganizers, note: 'Accounts with organizer role' },
      { label: 'Total events', value: data.totalEvents, note: `${data.publishedEvents} published` },
      { label: 'Total registrations', value: data.totalRegistrations, note: 'Across all events' },
      {
        label: 'Pending organizer requests',
        value: data.pendingOrganizerRequests,
        note: 'Organizer access review',
      },
      { label: 'Unpublished events', value: data.unpublishedEvents, note: 'Not publicly listed' },
      {
        label: 'Suspended accounts',
        value: data.suspendedUsers,
        note: 'Cannot sign in or use APIs',
      },
      {
        label: 'Published events',
        value: data.publishedEvents,
        note: 'Currently visible to attendees',
      },
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.data.set(null);
    this.loading.set(true);
    this.errorMessage.set('');
    this.adminApi.getDashboard().subscribe({
      next: (response) => {
        if (response === null) {
          this.data.set(null);
        } else if (isAdminDashboardResponse(response)) {
          this.data.set(response);
        } else {
          this.errorMessage.set('The server returned invalid dashboard data. Please retry.');
        }
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.errorMessage.set(error.message);
        this.loading.set(false);
      },
    });
  }
}

function isAdminDashboardResponse(value: unknown): value is AdminDashboard {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;
  const countProperties = [
    'totalUsers',
    'activeUsers',
    'suspendedUsers',
    'totalOrganizers',
    'totalEvents',
    'publishedEvents',
    'unpublishedEvents',
    'totalRegistrations',
    'pendingOrganizerRequests',
  ];
  return (
    countProperties.every(
      (property) => typeof response[property] === 'number' && Number.isFinite(response[property]),
    ) && Array.isArray(response['recentActivity'])
  );
}
