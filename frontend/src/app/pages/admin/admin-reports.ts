import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminContentReport, AdminPage } from '../../models/admin.model';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Trust and safety</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Reports &amp; moderation</h2>
        <p class="mt-1 text-sm text-slate-500">Review event and organizer reports. Every decision is added to the audit history.</p>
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
        <input aria-label="Search reports" [(ngModel)]="search" (keyup.enter)="applyFilters()" placeholder="Search reporter or report reason"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
        <select aria-label="Filter reports by status" [(ngModel)]="status" (ngModelChange)="applyFilters()"
          class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
          <option value="">All statuses</option><option value="PENDING">Pending</option><option value="REVIEWED">Reviewed</option>
          <option value="ACTION_TAKEN">Action taken</option><option value="REJECTED">Rejected</option>
        </select>
        <button type="button" (click)="applyFilters()" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Search</button>
      </section>
      <section class="space-y-3">
        @if (loading) {
          <div class="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500" aria-live="polite">Loading reports…</div>
        } @else if (loadError) {
          <div class="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">Reports could not be loaded.</div>
        } @else if (!reports.content.length) {
          <div class="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">No reports match these filters.</div>
        } @else {
          @for (report of reports.content; track report.id) {
            <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div class="min-w-0 flex-1 space-y-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{{ report.status }}</span>
                    <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{{ report.targetName }} · {{ report.targetType }} #{{ report.targetId }}</span>
                    <time class="text-xs text-slate-500">{{ report.createdAt | date:'medium' }}</time>
                  </div>
                  <h3 class="font-semibold text-slate-900">{{ report.reason }}</h3>
                  <p class="text-sm text-slate-700">{{ report.details || 'No additional details.' }}</p>
                  <p class="text-xs text-slate-500">Reported by {{ report.reporterName }} ({{ report.reporterEmail }})</p>
                  @if (report.reviewNotes) {
                    <p class="text-xs text-slate-500">Decision by {{ report.reviewerName }}: {{ report.reviewNotes }}</p>
                  }
                </div>
                @if (report.status === 'PENDING') {
                  <div class="flex shrink-0 flex-wrap gap-2">
                    <button type="button" [disabled]="savingId === report.id" (click)="review(report, 'REVIEWED')"
                      class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Mark reviewed</button>
                    <button type="button" [disabled]="savingId === report.id" (click)="review(report, 'REJECTED')"
                      class="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject report</button>
                    <button type="button" [disabled]="savingId === report.id" (click)="review(report, 'ACTION_TAKEN')"
                      class="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Record action</button>
                  </div>
                }
              </div>
            </article>
          }
          <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3">
            <p class="text-xs text-slate-500">{{ reports.totalElements }} reports · Page {{ reports.number + 1 }} of {{ reports.totalPages || 1 }}</p>
            <div class="flex gap-2">
              <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Previous</button>
              <button type="button" (click)="goToPage(page + 1)" [disabled]="reports.last" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminReportsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  reports: AdminPage<AdminContentReport> = {
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 20, first: true, last: true,
  };
  search = '';
  status = 'PENDING';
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

  review(report: AdminContentReport, status: AdminContentReport['status']): void {
    if (status === 'ACTION_TAKEN'
      && !window.confirm(`Take moderation action on this ${report.targetType.toLowerCase()}?`)) return;
    const notes = window.prompt(`Add the decision notes for report #${report.id}:`)?.trim();
    if (!notes) return;
    this.savingId = report.id;
    this.notice = '';
    this.errorMessage = '';
    this.adminApi.reviewReport(report.id, status, notes).subscribe({
      next: () => {
        this.savingId = null;
        this.notice = `Report #${report.id} marked ${status.toLowerCase().replace('_', ' ')}.`;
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
    this.changeDetector.markForCheck();
    this.adminApi.getReports({ search: this.search, status: this.status, page: this.page, size: this.size }).subscribe({
      next: (data) => {
        this.reports = data;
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
