import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApiService } from '../../../services/admin-api.service';
import { AdminPage } from '../../../models/admin.model';
import { OrganizerRequestResponse } from '../../../models/auth.model';

@Component({
  selector: 'app-admin-requests',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="min-h-screen bg-slate-50/60 pb-24">

      <!-- Header Section -->
      <div class="bg-white border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-100 text-purple-700 text-xs font-semibold mb-2">
                <span>System Administration</span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Organizer Access Requests
              </h1>
              <p class="mt-1 text-sm text-slate-500">
                Review submitted applications from attendees wishing to publish and manage events on Evently.
              </p>
            </div>

            <!-- Tab Filters -->
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="setFilter('PENDING')"
                [class]="filterStatus === 'PENDING' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer">
                Pending Requests
              </button>
              <button
                type="button"
                (click)="setFilter('APPROVED')"
                [class]="filterStatus === 'APPROVED' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer">
                Approved
              </button>
              <button
                type="button"
                (click)="setFilter('REJECTED')"
                [class]="filterStatus === 'REJECTED' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer">
                Rejected
              </button>
              <button
                type="button"
                (click)="setFilter('')"
                [class]="filterStatus === '' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer">
                All History
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Body -->
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">

        @if (successMessage) {
          <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <svg class="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
              </svg>
              <span>{{ successMessage }}</span>
            </div>
            <button (click)="successMessage = ''">&times;</button>
          </div>
        }

        @if (errorMessage) {
          <div role="alert" class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <span>{{ errorMessage }}</span>
            <button type="button" (click)="loadRequests()" class="font-semibold underline">Retry</button>
          </div>
        }

        @if (isLoading) {
          <div class="space-y-4">
            @for (i of [1, 2, 3]; track i) {
              <div class="bg-white p-6 rounded-2xl border border-slate-200 animate-pulse space-y-3">
                <div class="w-1/4 h-5 bg-slate-100 rounded"></div>
                <div class="w-1/2 h-4 bg-slate-100 rounded"></div>
              </div>
            }
          </div>
        } @else if (loadError) {
          <div class="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-sm text-slate-500">
            Organizer requests could not be loaded.
          </div>
        } @else if (requests.length === 0) {
          <div class="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <h3 class="text-base font-bold text-slate-800">
              {{ filterStatus === 'PENDING' ? 'No pending requests at this time' : 'No requests found' }}
            </h3>
            <p class="text-xs text-slate-500">
              New access requests submitted by users will appear here for review.
            </p>
          </div>
        } @else {
          <div class="space-y-4">
            @for (req of requests; track req.id) {
              <div class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-purple-200 transition-all">
                <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">

                  <!-- Applicant Info & Reason -->
                  <div class="space-y-2 flex-1">
                    <div class="flex items-center gap-2">
                      <span
                        class="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                        [class]="getStatusBadge(req.status)">
                        {{ req.status }}
                      </span>
                      <span class="text-xs text-slate-400">
                        Requested on {{ req.requestedAt | date:'medium' }}
                      </span>
                    </div>

                    <div class="flex items-center gap-2">
                      <h2 class="text-base font-bold text-slate-900">{{ req.userName }}</h2>
                      <span class="text-xs text-slate-500">({{ req.userEmail }})</span>
                    </div>

                    @if (req.organizationName) {
                      <div class="text-xs font-semibold text-purple-700">
                        Organization: {{ req.organizationName }}
                      </div>
                    }

                    <div class="p-3 bg-slate-50 rounded-xl text-xs text-slate-700 leading-relaxed border border-slate-100">
                      <span class="font-semibold text-slate-900">Application Statement: </span>
                      {{ req.reason }}
                    </div>

                    @if (req.reviewNotes) {
                      <div class="text-xs text-slate-500 italic">
                        Review notes: {{ req.reviewNotes }} (Reviewed on {{ req.reviewedAt | date:'medium' }})
                      </div>
                    }
                  </div>

                  <!-- Actions -->
                  @if (req.status === 'PENDING') {
                    <div class="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        (click)="rejectRequest(req.id)"
                        [disabled]="savingRequestId === req.id"
                        class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer">
                        {{ savingRequestId === req.id ? 'Saving…' : 'Reject' }}
                      </button>
                      <button
                        type="button"
                        (click)="approveRequest(req.id)"
                        [disabled]="savingRequestId === req.id"
                        class="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer">
                        {{ savingRequestId === req.id ? 'Saving…' : 'Approve & Promote' }}
                      </button>
                    </div>
                  }
                </div>
              </div>
            }
            <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3">
              <p class="text-xs text-slate-500">
                {{ pageData?.totalElements ?? 0 }} requests · Page {{ pageData ? pageData.number + 1 : 1 }} of {{ pageData?.totalPages || 1 }}
              </p>
              <div class="flex gap-2">
                <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button>
                <button type="button" (click)="goToPage(page + 1)" [disabled]="pageData?.last"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button>
              </div>
            </div>
          </div>
        }

      </div>
    </div>
  `,
})
export class AdminRequestsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  requests: OrganizerRequestResponse[] = [];
  pageData: AdminPage<OrganizerRequestResponse> | null = null;
  page = 0;
  readonly pageSize = 20;
  filterStatus = 'PENDING';
  isLoading = true;
  successMessage = '';
  errorMessage = '';
  loadError = false;
  savingRequestId: number | null = null;

  ngOnInit(): void {
    this.loadRequests();
  }

  loadRequests(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.loadError = false;
    this.requests = [];
    this.pageData = null;
    this.changeDetector.markForCheck();
    this.adminApi.getOrganizerRequests({
      status: this.filterStatus || undefined,
      page: this.page,
      size: this.pageSize,
    }).subscribe({
      next: (data) => {
        this.pageData = data;
        this.requests = data.content;
        this.isLoading = false;
        this.loadError = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        this.errorMessage = err.message ?? 'Failed to load requests.';
        this.isLoading = false;
        this.loadError = true;
        this.changeDetector.markForCheck();
      },
    });
  }

  goToPage(page: number): void {
    this.page = page;
    this.loadRequests();
  }

  setFilter(status: string): void {
    this.filterStatus = status;
    this.page = 0;
    this.loadRequests();
  }

  approveRequest(id: number): void {
    if (this.savingRequestId !== null
      || !window.confirm('Approve this organizer request and grant ORGANIZER access?')) return;
    const notes = prompt('Optional approval notes:') ?? undefined;
    this.savingRequestId = id;
    this.adminApi.approveOrganizerRequest(id, notes).subscribe({
      next: () => {
        this.savingRequestId = null;
        this.successMessage = 'User application approved! Role updated to ORGANIZER.';
        this.changeDetector.markForCheck();
        this.loadRequests();
      },
      error: (err) => {
        this.savingRequestId = null;
        this.errorMessage = err.message ?? 'Failed to approve application.';
        this.changeDetector.markForCheck();
      },
    });
  }

  rejectRequest(id: number): void {
    if (this.savingRequestId !== null) return;
    const notes = prompt('Reason for rejection:') ?? undefined;
    if (!notes?.trim()) return;
    this.savingRequestId = id;
    this.adminApi.rejectOrganizerRequest(id, notes.trim()).subscribe({
      next: () => {
        this.savingRequestId = null;
        this.successMessage = 'Application rejected.';
        this.changeDetector.markForCheck();
        this.loadRequests();
      },
      error: (err) => {
        this.savingRequestId = null;
        this.errorMessage = err.message ?? 'Failed to reject application.';
        this.changeDetector.markForCheck();
      },
    });
  }

  getStatusBadge(status: string): string {
    switch (status) {
      case 'APPROVED':
        return 'bg-emerald-100 text-emerald-800';
      case 'PENDING':
        return 'bg-amber-100 text-amber-800';
      case 'REJECTED':
        return 'bg-rose-100 text-rose-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  }
}
