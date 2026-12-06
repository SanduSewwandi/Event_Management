import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { AdminPage, AdminUser } from '../../models/admin.model';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Account administration</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">User management</h2>
        <p class="mt-1 text-sm text-slate-500">Search accounts, manage roles, and suspend accounts with an audit reason.</p>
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

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="grid gap-3 md:grid-cols-[minmax(12rem,1fr)_12rem_12rem_auto]">
          <label class="sr-only" for="user-search">Search users</label>
          <input id="user-search" [(ngModel)]="search" (keyup.enter)="applyFilters()" placeholder="Search name or email"
            class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100">
          <label class="sr-only" for="user-role">Filter by role</label>
          <select id="user-role" [(ngModel)]="role" (ngModelChange)="applyFilters()"
            class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
            <option value="">All roles</option>
            <option value="USER">User</option>
            <option value="ORGANIZER">Organizer</option>
            <option value="ADMIN">Admin</option>
          </select>
          <label class="sr-only" for="user-status">Filter by account status</label>
          <select id="user-status" [(ngModel)]="activeFilter" (ngModelChange)="applyFilters()"
            class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm">
            <option value="">All account statuses</option>
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
          <button type="button" (click)="applyFilters()" class="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Search
          </button>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading) {
          <div class="space-y-3 p-6" aria-label="Loading users">
            @for (row of [1, 2, 3]; track row) {
              <div class="h-12 animate-pulse rounded-lg bg-slate-100"></div>
            }
          </div>
        } @else if (loadError) {
          <div class="px-6 py-14 text-center text-sm text-slate-500">User data could not be loaded.</div>
        } @else if (!users.content.length) {
          <div class="px-6 py-14 text-center">
            <h3 class="font-semibold text-slate-800">No users found</h3>
            <p class="mt-1 text-sm text-slate-500">Try changing or clearing the search filters.</p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[760px] text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" class="px-5 py-3">User</th>
                  <th scope="col" class="px-5 py-3">Role</th>
                  <th scope="col" class="px-5 py-3">Status</th>
                  <th scope="col" class="px-5 py-3">Joined</th>
                  <th scope="col" class="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (user of users.content; track user.id) {
                  <tr>
                    <td class="px-5 py-4">
                      <p class="font-semibold text-slate-900">{{ user.fullName }}</p>
                      <p class="mt-0.5 text-xs text-slate-500">{{ user.email }}</p>
                      <p class="mt-0.5 text-[11px] text-slate-400">Account #{{ user.id }}</p>
                    </td>
                    <td class="px-5 py-4">
                      <label class="sr-only" [for]="'role-' + user.id">Role for {{ user.fullName }}</label>
                      <select [id]="'role-' + user.id" [ngModel]="user.role"
                        (ngModelChange)="changeRole(user, $event)" [disabled]="savingId === user.id"
                        class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
                        <option value="USER">User</option>
                        <option value="ORGANIZER">Organizer</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </td>
                    <td class="px-5 py-4">
                      <span [class]="user.active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
                        class="rounded-full px-2.5 py-1 text-xs font-semibold">
                        {{ user.active ? 'Active' : 'Suspended' }}
                      </span>
                    </td>
                    <td class="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{{ user.createdAt | date:'mediumDate' }}</td>
                    <td class="px-5 py-4">
                      <button type="button" [disabled]="savingId === user.id" (click)="toggleStatus(user)"
                        class="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50"
                        [class]="user.active ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'">
                        {{ user.active ? 'Suspend' : 'Reactivate' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-xs text-slate-500">{{ users.totalElements }} accounts · Page {{ users.number + 1 }} of {{ users.totalPages || 1 }}</p>
            <div class="flex gap-2">
              <button type="button" (click)="goToPage(page - 1)" [disabled]="page === 0"
                class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button>
              <button type="button" (click)="goToPage(page + 1)" [disabled]="users.last"
                class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminUsersComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  users: AdminPage<AdminUser> = {
    content: [],
    totalElements: 0,
    totalPages: 0,
    number: 0,
    size: 20,
    first: true,
    last: true,
  };
  search = '';
  role = '';
  activeFilter: '' | 'true' | 'false' = '';
  page = 0;
  readonly size = 20;
  loading = true;
  savingId: number | null = null;
  errorMessage = '';
  loadError = false;
  notice = '';

  ngOnInit(): void {
    this.load();
  }

  applyFilters(): void {
    this.page = 0;
    this.load();
  }

  retry(): void {
    this.load();
  }

  goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  changeRole(user: AdminUser, role: AdminUser['role']): void {
    if (role === user.role || !window.confirm(`Change ${user.fullName}'s role to ${role}?`)) return;
    this.savingId = user.id;
    this.errorMessage = '';
    this.notice = '';
    this.adminApi.updateUserRole(user.id, role).subscribe({
      next: () => {
        this.notice = `Role updated for ${user.fullName}.`;
        this.load();
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.savingId = null;
        this.changeDetector.markForCheck();
      },
    });
  }

  toggleStatus(user: AdminUser): void {
    const active = !user.active;
    const reason = active ? undefined : window.prompt(`Reason for suspending ${user.fullName}:`);
    if (!active && (!reason?.trim() || !window.confirm(`Suspend ${user.fullName}'s account?`))) return;
    if (active && !window.confirm(`Reactivate ${user.fullName}'s account?`)) return;

    this.savingId = user.id;
    this.errorMessage = '';
    this.notice = '';
    this.adminApi.updateUserStatus(user.id, active, reason?.trim()).subscribe({
      next: () => {
        this.notice = `${user.fullName}'s account was ${active ? 'reactivated' : 'suspended'}.`;
        this.load();
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.savingId = null;
        this.changeDetector.markForCheck();
      },
    });
  }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.loadError = false;
    this.users = {
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: this.page,
      size: this.size,
      first: this.page === 0,
      last: true,
    };
    this.adminApi.getUsers({
      search: this.search,
      role: this.role,
      active: this.activeFilter === '' ? undefined : this.activeFilter === 'true',
      page: this.page,
      size: this.size,
    }).subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
        this.loadError = false;
        this.savingId = null;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        this.loadError = true;
        this.savingId = null;
        this.changeDetector.markForCheck();
      },
    });
  }
}
