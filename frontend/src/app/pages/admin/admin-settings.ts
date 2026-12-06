import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminAnnouncement, AdminPlatformSettings } from '../../models/admin.model';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Platform configuration</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Platform settings</h2>
        <p class="mt-1 text-sm text-slate-500">Changes are saved to the database and recorded in Admin audit history.</p>
      </header>
      @if (notice) { <div role="status" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{{ notice }}</div> }
      @if (errorMessage) {
        <div role="alert" class="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{{ errorMessage }}</span>
          <button type="button" (click)="retry()" class="shrink-0 font-semibold underline">Retry</button>
        </div>
      }
      @if (loading) {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500" aria-live="polite">Loading platform settings…</div>
      } @else if (settings) {
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 class="font-semibold text-slate-900">Registration rules</h3>
          <p class="mt-1 text-sm text-slate-500">Set the maximum number of tickets one registration can reserve (1–50).</p>
          <div class="mt-4 flex max-w-sm gap-3">
            <label for="ticket-limit" class="sr-only">Maximum tickets per registration</label>
            <input id="ticket-limit" type="number" min="1" max="50" [(ngModel)]="ticketLimit"
              class="w-32 rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <button type="button" [disabled]="saving" (click)="saveTicketLimit()"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save rule</button>
          </div>
        </section>
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 class="font-semibold text-slate-900">Event categories</h3>
          <p class="mt-1 text-sm text-slate-500">Disabled categories are hidden from discovery and cannot be selected for new or changed event categories.</p>
          <div class="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            @for (category of settings.categories; track category.category) {
              <label class="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm">
                <span>{{ category.category.replaceAll('_', ' ') }}</span>
                <input type="checkbox" [checked]="category.enabled" [disabled]="savingCategory === category.category"
                  (change)="toggleCategory(category.category, $any($event.target).checked)" class="h-4 w-4 accent-indigo-600">
              </label>
            } @empty {
              <p class="text-sm text-slate-500">No event categories are configured.</p>
            }
          </div>
        </section>
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 class="font-semibold text-slate-900">Platform announcements</h3>
              <p class="mt-1 text-sm text-slate-500">Active announcements are available to the public application.</p>
            </div>
          </div>
          <form (ngSubmit)="createAnnouncement()" class="mt-4 space-y-3">
            <label for="announcement" class="sr-only">Announcement message</label>
            <textarea id="announcement" [(ngModel)]="newAnnouncement" name="announcement" required maxlength="500" rows="3"
              placeholder="Write an announcement (up to 500 characters)"
              class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"></textarea>
            <label class="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" [(ngModel)]="announcementEnabled" name="announcementEnabled" class="h-4 w-4 accent-indigo-600">
              Publish immediately
            </label>
            <button type="submit" [disabled]="saving || !newAnnouncement.trim()"
              class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Add announcement</button>
          </form>
          <div class="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            @for (announcement of settings.announcements; track announcement.id) {
              <div class="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p class="text-sm text-slate-800">{{ announcement.message }}</p>
                  <p class="mt-1 text-xs text-slate-500">By {{ announcement.createdBy }} · {{ announcement.createdAt | date:'medium' }}</p>
                </div>
                <button type="button" [disabled]="savingAnnouncementId === announcement.id"
                  (click)="toggleAnnouncement(announcement)"
                  class="shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold"
                  [class]="announcement.enabled ? 'border-amber-200 text-amber-800' : 'border-emerald-200 text-emerald-800'">
                  {{ announcement.enabled ? 'Unpublish' : 'Publish' }}
                </button>
              </div>
            } @empty {
              <p class="py-5 text-sm text-slate-500">No announcements have been created.</p>
            }
          </div>
        </section>
      } @else if (errorMessage) {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Platform settings could not be loaded.</div>
      }
    </div>
  `,
})
export class AdminSettingsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  settings: AdminPlatformSettings | null = null;
  ticketLimit = 5;
  newAnnouncement = '';
  announcementEnabled = true;
  loading = true;
  saving = false;
  savingCategory: string | null = null;
  savingAnnouncementId: number | null = null;
  errorMessage = '';
  notice = '';
  private retryAction: (() => void) | null = null;

  ngOnInit(): void { this.load(); }

  retry(): void { this.retryAction?.(); }

  saveTicketLimit(): void {
    this.saving = true;
    this.finish(
      this.adminApi.updateTicketLimit(this.ticketLimit),
      'Registration rule saved.',
      undefined,
      () => this.saveTicketLimit()
    );
  }

  toggleCategory(category: string, enabled: boolean): void {
    this.savingCategory = category;
    this.clearMessages();
    const retry = () => this.toggleCategory(category, enabled);
    this.retryAction = retry;
    this.adminApi.updateCategory(category, enabled).subscribe({
      next: (settings) => {
        this.settings = settings;
        this.savingCategory = null;
        this.notice = 'Category setting saved.';
        this.retryAction = null;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.savingCategory = null;
        this.errorMessage = error.message;
        this.retryAction = retry;
        this.changeDetector.markForCheck();
      },
    });
  }

  createAnnouncement(): void {
    const message = this.newAnnouncement.trim();
    if (!message) return;
    this.saving = true;
    const enabled = this.announcementEnabled;
    this.finish(
      this.adminApi.createAnnouncement(message, enabled),
      'Announcement saved.',
      () => {
        this.newAnnouncement = '';
      },
      () => this.createAnnouncement()
    );
  }

  toggleAnnouncement(announcement: AdminAnnouncement): void {
    this.savingAnnouncementId = announcement.id;
    this.clearMessages();
    const retry = () => this.toggleAnnouncement(announcement);
    this.retryAction = retry;
    this.adminApi.updateAnnouncement(announcement.id, announcement.message, !announcement.enabled).subscribe({
      next: (settings) => {
        this.settings = settings;
        this.savingAnnouncementId = null;
        this.notice = 'Announcement status updated.';
        this.retryAction = null;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.savingAnnouncementId = null;
        this.errorMessage = error.message;
        this.retryAction = retry;
        this.changeDetector.markForCheck();
      },
    });
  }

  private finish(
    request: ReturnType<AdminApiService['updateTicketLimit']>,
    successMessage: string,
    afterSuccess?: () => void,
    retry?: () => void
  ): void {
    this.clearMessages();
    this.retryAction = retry ?? null;
    request.subscribe({
      next: (settings) => {
        this.settings = settings;
        this.ticketLimit = settings.maxTicketsPerRegistration;
        this.saving = false;
        this.notice = successMessage;
        afterSuccess?.();
        this.retryAction = null;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.saving = false;
        this.errorMessage = error.message;
        this.retryAction = retry ?? null;
        this.changeDetector.markForCheck();
      },
    });
  }

  private load(): void {
    this.loading = true;
    this.clearMessages();
    this.retryAction = () => this.load();
    this.changeDetector.markForCheck();
    this.adminApi.getPlatformSettings().subscribe({
      next: (settings) => {
        this.settings = settings;
        this.ticketLimit = settings.maxTicketsPerRegistration;
        this.loading = false;
        this.retryAction = null;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.loading = false;
        this.errorMessage = error.message;
        this.changeDetector.markForCheck();
      },
    });
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.notice = '';
    this.retryAction = null;
  }
}
