import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div class="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <a routerLink="/admin/dashboard" class="flex items-center gap-3 font-bold text-slate-900">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm text-white">E</span>
          <span>Evently <span class="font-medium text-slate-500">Administration</span></span>
        </a>
        <div class="flex items-center gap-3">
          <span class="hidden text-sm font-medium text-slate-600 sm:inline">
            {{ authService.currentUser()?.fullName }}
          </span>
          <span class="rounded-md bg-purple-100 px-2 py-1 text-[10px] font-bold tracking-wide text-purple-800">ADMIN</span>
          <button
            type="button"
            (click)="authService.logout()"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700">
            Sign out
          </button>
        </div>
      </div>
    </header>
    <div class="min-h-[calc(100vh-4rem)] bg-slate-100/70">
      <div class="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        <aside class="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)] lg:w-64">
          <div class="mb-5 px-3 pt-2">
            <p class="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Evently</p>
            <h1 class="mt-1 text-lg font-bold text-slate-900">Administration</h1>
          </div>
          <nav aria-label="Admin navigation" class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col">
            @for (item of navigation; track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="bg-indigo-50 text-indigo-700"
                [routerLinkActiveOptions]="{ exact: true }"
                class="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900">
                {{ item.label }}
              </a>
            }
          </nav>
          <div class="mt-6 hidden border-t border-slate-100 px-3 pt-4 text-xs leading-5 text-slate-500 lg:block">
            Administrative actions are restricted to verified Admin accounts and recorded for review.
          </div>
        </aside>
        <section class="min-w-0 flex-1">
          <router-outlet></router-outlet>
        </section>
      </div>
    </div>
  `,
})
export class AdminLayoutComponent {
  readonly authService = inject(AuthService);

  readonly navigation = [
    { path: '/admin/dashboard', label: 'Dashboard' },
    { path: '/admin/users', label: 'Users' },
    { path: '/admin/requests', label: 'Organizer Requests' },
    { path: '/admin/events', label: 'Events' },
    { path: '/admin/registrations', label: 'Registrations' },
    { path: '/admin/payments', label: 'Payments' },
    { path: '/admin/reports', label: 'Reports & Moderation' },
    { path: '/admin/analytics', label: 'Analytics' },
    { path: '/admin/audit-logs', label: 'Audit Logs' },
    { path: '/admin/settings', label: 'Platform Settings' },
    { path: '/admin/profile', label: 'Admin Profile' },
  ];
}
