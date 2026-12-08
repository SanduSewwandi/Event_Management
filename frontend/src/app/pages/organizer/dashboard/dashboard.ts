import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { AuthService } from '../../../services/auth.service';
import { OrganizerDashboardStats, ApiEvent } from '../../../models/event.model';

@Component({
  selector: 'app-organizer-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="min-h-screen bg-slate-50/60 pb-20">

      <!-- Header Banner -->
      <div class="bg-white border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-2">
                <span class="w-2 h-2 rounded-full bg-indigo-600"></span>
                <span>Organizer Workspace</span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Welcome, {{ authService.currentUser()?.fullName }}
              </h1>
              <p class="mt-1 text-sm text-slate-500">
                Manage your live events, review registrations, and draft new experiences.
              </p>
            </div>

            <div class="flex items-center gap-3">
              <a
                routerLink="/organizer/events"
                class="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                Manage Events
              </a>
              <a
                routerLink="/organizer/events/create"
                class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm hover:shadow transition-all flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
                </svg>
                <span>Create Event</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Content -->
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">

        <!-- Loading State -->
        @if (isLoading) {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs animate-pulse space-y-3">
                <div class="w-10 h-10 bg-slate-100 rounded-xl"></div>
                <div class="w-24 h-4 bg-slate-100 rounded"></div>
                <div class="w-16 h-8 bg-slate-100 rounded"></div>
              </div>
            }
          </div>
        } @else if (errorMessage) {
          <div role="alert" class="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            <p class="font-semibold">{{ errorMessage }}</p>
            <button
              type="button"
              (click)="loadStats()"
              class="mt-3 rounded-lg bg-rose-100 px-4 py-2 text-xs font-bold text-rose-800 hover:bg-rose-200">
              Retry
            </button>
          </div>
        } @else if (stats) {
          <!-- Summary Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            <!-- Total Events -->
            <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Events</span>
                <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                  </svg>
                </div>
              </div>
              <p class="text-3xl font-extrabold text-slate-900">{{ stats.totalEvents }}</p>
              <p class="mt-1 text-xs text-slate-500">Events organized by you</p>
            </div>

            <!-- Published Events -->
            <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Published</span>
                <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
              </div>
              <p class="text-3xl font-extrabold text-emerald-600">{{ stats.publishedEvents }}</p>
              <p class="mt-1 text-xs text-slate-500">Live on common discovery</p>
            </div>

            <!-- Draft Events -->
            <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:border-amber-200 transition-colors">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Drafts</span>
                <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                  </svg>
                </div>
              </div>
              <p class="text-3xl font-extrabold text-amber-600">{{ stats.draftEvents }}</p>
              <p class="mt-1 text-xs text-slate-500">Unpublished or pending edits</p>
            </div>

            <!-- Total Registrations -->
            <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Attendees</span>
                <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
                  </svg>
                </div>
              </div>
              <p class="text-3xl font-extrabold text-blue-600">{{ stats.totalRegistrations }}</p>
              <p class="mt-1 text-xs text-slate-500">Confirmed registrations</p>
            </div>
          </div>

          <!-- Recent Events Table -->
          <div class="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div class="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 class="text-lg font-bold text-slate-900">Recent Events</h2>
                <p class="text-xs text-slate-500">Latest events created under your organizer account</p>
              </div>
              <a
                routerLink="/organizer/events"
                class="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                View all &rarr;
              </a>
            </div>

            @if (stats.recentEvents.length === 0) {
              <div class="p-12 text-center space-y-4">
                <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                  </svg>
                </div>
                <h3 class="text-base font-bold text-slate-800">No events found yet</h3>
                <p class="text-xs text-slate-500 max-w-sm mx-auto">
                  Get started by publishing your first conference, workshop, or gathering.
                </p>
                <a
                  routerLink="/organizer/events/create"
                  class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-xs hover:bg-indigo-700">
                  <span>Create Your First Event</span>
                </a>
              </div>
            } @else {
              <div class="overflow-x-auto">
                <table class="w-full text-left text-sm">
                  <thead class="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th class="py-3.5 px-6">Event Details</th>
                      <th class="py-3.5 px-6">Category</th>
                      <th class="py-3.5 px-6">Status</th>
                      <th class="py-3.5 px-6">Start Date</th>
                      <th class="py-3.5 px-6">Capacity & Regs</th>
                      <th class="py-3.5 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-slate-700">
                    @for (event of stats.recentEvents; track event.id) {
                      <tr class="hover:bg-slate-50/70 transition-colors">
                        <td class="py-4 px-6">
                          <div class="font-bold text-slate-900 hover:text-indigo-600 cursor-pointer" [routerLink]="['/events', event.id]">
                            {{ event.title }}
                          </div>
                          <div class="text-xs text-slate-500 truncate max-w-xs">{{ event.location }}</div>
                        </td>
                        <td class="py-4 px-6">
                          <span class="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                            {{ event.category }}
                          </span>
                        </td>
                        <td class="py-4 px-6">
                          <span
                            class="text-xs font-bold px-2.5 py-1 rounded-full"
                            [class]="getStatusBadgeClass(event.status)">
                            {{ event.status }}
                          </span>
                        </td>
                        <td class="py-4 px-6 text-xs text-slate-600">
                          {{ event.startDateTime | date:'mediumDate' }}
                        </td>
                        <td class="py-4 px-6">
                          <div class="text-xs font-bold text-slate-900">
                            {{ event.registeredCount ?? 0 }} / {{ event.capacity }}
                          </div>
                          <div class="text-[11px] text-slate-500">
                            {{ event.availableSeats ?? event.capacity }} seats open
                          </div>
                        </td>
                        <td class="py-4 px-6 text-right space-x-2">
                          <a
                            [routerLink]="['/organizer/events', event.id, 'edit']"
                            class="inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-800 p-1">
                            Edit
                          </a>
                          <a
                            [routerLink]="['/organizer/events']"
                            class="inline-block text-xs font-semibold text-slate-600 hover:text-slate-800 p-1">
                            Manage
                          </a>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class OrganizerDashboardComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly eventService = inject(EventService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  isLoading = false;
  stats: OrganizerDashboardStats | null = null;
  errorMessage = '';

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats(): void {
    if (this.isLoading) return;
    this.isLoading = true;
    this.errorMessage = '';
    this.stats = null;
    this.eventService.getOrganizerStats().subscribe({
      next: (data) => {
        this.stats = data;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load organizer stats:', err);
        this.errorMessage =
          err.error?.message ?? 'Failed to load organizer statistics. Please try again.';
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  getStatusBadgeClass(status?: string): string {
    switch (status?.toUpperCase()) {
      case 'PUBLISHED':
        return 'bg-emerald-100 text-emerald-800';
      case 'DRAFT':
        return 'bg-amber-100 text-amber-800';
      case 'UNPUBLISHED':
        return 'bg-slate-100 text-slate-700';
      case 'COMPLETED':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  }
}
