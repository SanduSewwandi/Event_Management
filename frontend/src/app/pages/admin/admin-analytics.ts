import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminAnalytics, AdminDailyMetric } from '../../models/admin.model';

@Component({
  selector: 'app-admin-analytics',
  standalone: true,
  imports: [DatePipe, FormsModule, NgTemplateOutlet],
  template: `
    <div class="space-y-6">
      <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-sm font-semibold text-indigo-600">Platform insights</p>
          <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Reports &amp; analytics</h2>
          <p class="mt-1 text-sm text-slate-500">Database-backed activity for the selected date range.</p>
        </div>
        <button type="button" (click)="exportCsv()" [disabled]="loading || exporting"
          class="rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 disabled:opacity-50">
          {{ exporting ? 'Preparing CSV…' : 'Export CSV' }}
        </button>
      </header>
      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }
      <section class="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_1fr_auto]">
        <label class="text-xs font-semibold text-slate-600">From
          <input type="date" [(ngModel)]="from" class="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
        </label>
        <label class="text-xs font-semibold text-slate-600">To
          <input type="date" [(ngModel)]="to" class="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
        </label>
        <button type="button" (click)="load()" class="self-end rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Apply range</button>
      </section>
      @if (loading) {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500" aria-live="polite">Loading analytics…</div>
      } @else if (errorMessage && !analytics) {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Analytics could not be loaded.</div>
      } @else if (analytics) {
        <div class="grid gap-5 xl:grid-cols-3">
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="font-semibold text-slate-900">User growth</h3>
            <p class="mb-4 mt-1 text-xs text-slate-500">New accounts per day</p>
            <div class="space-y-3">
              @for (metric of analytics.userGrowth; track metric.day) { <ng-container *ngTemplateOutlet="metricRow; context: {$implicit: metric, max: maxCount(analytics.userGrowth)}"></ng-container> }
              @if (!analytics.userGrowth.length) { <p class="text-sm text-slate-500">No user signups in this range.</p> }
            </div>
          </section>
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="font-semibold text-slate-900">Event creation</h3>
            <p class="mb-4 mt-1 text-xs text-slate-500">New events per day</p>
            <div class="space-y-3">
              @for (metric of analytics.eventCreation; track metric.day) { <ng-container *ngTemplateOutlet="metricRow; context: {$implicit: metric, max: maxCount(analytics.eventCreation)}"></ng-container> }
              @if (!analytics.eventCreation.length) { <p class="text-sm text-slate-500">No events created in this range.</p> }
            </div>
          </section>
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="font-semibold text-slate-900">Registrations</h3>
            <p class="mb-4 mt-1 text-xs text-slate-500">Registrations per day</p>
            <div class="space-y-3">
              @for (metric of analytics.registrationTrend; track metric.day) { <ng-container *ngTemplateOutlet="metricRow; context: {$implicit: metric, max: maxCount(analytics.registrationTrend)}"></ng-container> }
              @if (!analytics.registrationTrend.length) { <p class="text-sm text-slate-500">No registrations in this range.</p> }
            </div>
          </section>
        </div>
        <section class="grid gap-5 xl:grid-cols-2">
          <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <h3 class="border-b border-slate-100 px-5 py-4 font-semibold text-slate-900">Popular events</h3>
            @if (!analytics.popularEvents.length) { <p class="p-5 text-sm text-slate-500">No confirmed registrations in this range.</p> }
            @for (event of analytics.popularEvents; track event.eventId) {
              <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 last:border-0">
                <span class="truncate text-sm font-medium text-slate-800">{{ event.eventTitle }}</span>
                <span class="whitespace-nowrap text-xs text-slate-500">{{ event.registrations }} registrations · {{ event.tickets }} tickets</span>
              </div>
            }
          </div>
          <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <h3 class="border-b border-slate-100 px-5 py-4 font-semibold text-slate-900">Organizer activity</h3>
            @if (!analytics.organizerActivity.length) { <p class="p-5 text-sm text-slate-500">No organizer activity in this range.</p> }
            @for (organizer of analytics.organizerActivity; track organizer.organizerId) {
              <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 last:border-0">
                <span class="truncate text-sm font-medium text-slate-800">{{ organizer.organizerName }}</span>
                <span class="whitespace-nowrap text-xs text-slate-500">{{ organizer.events }} events · {{ organizer.registrations }} registrations</span>
              </div>
            }
          </div>
        </section>
      }
      <ng-template #metricRow let-metric let-max="max">
        <div class="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-2 text-xs">
          <time class="text-slate-500">{{ metric.day | date:'MMM d' }}</time>
          <div class="h-2 overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full bg-indigo-500" [style.width.%]="metric.count / max * 100"></div>
          </div>
          <span class="text-right font-semibold text-slate-700">{{ metric.count }}</span>
        </div>
      </ng-template>
    </div>
  `,
})
export class AdminAnalyticsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  analytics: AdminAnalytics | null = null;
  from = this.daysAgo(29);
  to = this.daysAgo(0);
  loading = true;
  exporting = false;
  errorMessage = '';
  private exportRetry = false;

  ngOnInit(): void { this.load(); }

  maxCount(metrics: AdminDailyMetric[]): number {
    return Math.max(1, ...metrics.map((metric) => metric.count));
  }

  load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.exportRetry = false;
    this.changeDetector.markForCheck();
    this.adminApi.getAnalytics(this.from, this.to).subscribe({
      next: (data) => {
        this.analytics = data;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.analytics = null;
        this.loading = false;
        this.errorMessage = error.message;
        this.changeDetector.markForCheck();
      },
    });
  }

  retry(): void {
    if (this.exportRetry) {
      this.exportCsv();
    } else {
      this.load();
    }
  }

  exportCsv(): void {
    this.exporting = true;
    this.errorMessage = '';
    this.exportRetry = false;
    this.changeDetector.markForCheck();
    this.adminApi.exportAnalytics(this.from, this.to).subscribe({
      next: (file) => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'evently-admin-analytics.csv';
        link.click();
        URL.revokeObjectURL(url);
        this.exporting = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.exporting = false;
        this.errorMessage = error.message;
        this.exportRetry = true;
        this.changeDetector.markForCheck();
      },
    });
  }

  private daysAgo(days: number): string {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString().slice(0, 10);
  }
}
