import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminAuditLog, AdminPage } from '../../models/admin.model';

@Component({
  selector: 'app-admin-audit-logs',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Accountability</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Audit logs</h2>
        <p class="mt-1 text-sm text-slate-500">Administrative actions are retained as an append-only history.</p>
      </header>
      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }
      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading) {
          <div class="p-6 text-sm text-slate-500" aria-live="polite">Loading audit history…</div>
        } @else if (errorMessage) {
          <div class="p-12 text-center text-sm text-slate-500">Audit history could not be loaded.</div>
        } @else if (!logs.content.length) {
          <div class="p-12 text-center text-sm text-slate-500">No administrative activity is recorded.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[800px] text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th class="px-5 py-3">Time</th><th class="px-5 py-3">Admin</th><th class="px-5 py-3">Action</th><th class="px-5 py-3">Target</th><th class="px-5 py-3">Reason / details</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (entry of logs.content; track entry.id) {
                  <tr>
                    <td class="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{{ entry.occurredAt | date:'medium' }}</td>
                    <td class="px-5 py-4 font-medium text-slate-800">{{ entry.adminName }}</td>
                    <td class="px-5 py-4"><span class="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{{ entry.actionType }}</span></td>
                    <td class="px-5 py-4 text-xs text-slate-600">{{ entry.targetType }}{{ entry.targetId === null ? '' : ' #' + entry.targetId }}</td>
                    <td class="max-w-sm px-5 py-4 text-xs text-slate-600"><p>{{ entry.description }}</p>@if (entry.reason) { <p class="mt-1 text-slate-500">Reason: {{ entry.reason }}</p> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex items-center justify-between border-t border-slate-100 px-5 py-4">
            <p class="text-xs text-slate-500">{{ logs.totalElements }} entries · Page {{ logs.number + 1 }} of {{ logs.totalPages || 1 }}</p>
            <div class="flex gap-2">
              <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Previous</button>
              <button type="button" (click)="goToPage(page + 1)" [disabled]="logs.last" class="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminAuditLogsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  logs: AdminPage<AdminAuditLog> = {
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 20, first: true, last: true,
  };
  page = 0;
  readonly size = 20;
  loading = true;
  errorMessage = '';

  ngOnInit(): void { this.load(); }
  goToPage(page: number): void { this.page = page; this.load(); }
  retry(): void { this.load(); }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.changeDetector.markForCheck();
    this.adminApi.getAuditLogs(this.page, this.size).subscribe({
      next: (logs) => {
        this.logs = logs;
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
