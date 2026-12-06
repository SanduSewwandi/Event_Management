import { Component, inject } from '@angular/core';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  template: `
    <div class="space-y-6">
      <header>
        <p class="text-sm font-semibold text-indigo-600">Account</p>
        <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900">Admin profile</h2>
        <p class="mt-1 text-sm text-slate-500">Your authenticated account details. Session credentials are never displayed here.</p>
      </header>
      @if (auth.currentUser(); as user) {
        <section class="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div class="grid gap-5 sm:grid-cols-2">
            <div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Name</p><p class="mt-1 font-semibold text-slate-900">{{ user.fullName }}</p></div>
            <div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</p><p class="mt-1 font-semibold text-slate-900">{{ user.email }}</p></div>
            <div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Role</p><p class="mt-1 inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">{{ auth.userRole() }}</p></div>
            <div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Account ID</p><p class="mt-1 font-mono text-sm text-slate-700">{{ user.id }}</p></div>
          </div>
        </section>
      } @else {
        <div role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">No authenticated Admin profile is available.</div>
      }
    </div>
  `,
})
export class AdminProfileComponent {
  readonly auth = inject(AuthService);
}
