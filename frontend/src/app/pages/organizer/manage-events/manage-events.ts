import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { EventService } from '../../../services/event.service';
import { ApiEvent, ApiRegistrationResponse } from '../../../models/event.model';

@Component({
  selector: 'app-manage-events',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="min-h-screen bg-slate-50/60 pb-24">

      <!-- Header Section -->
      <div class="bg-white border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold mb-2">
                <span>Organizer Workspace</span>
              </div>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Manage My Events
              </h1>
              <p class="mt-1 text-sm text-slate-500">
                View, publish, edit, or check attendee rosters for all events you manage.
              </p>
            </div>

            <a
              routerLink="/organizer/events/create"
              class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm hover:shadow transition-all inline-flex items-center gap-2 self-start md:self-auto">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
              </svg>
              <span>Create Event</span>
            </a>
          </div>

          <!-- Filter Tabs -->
          <div class="mt-8 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
            @for (tab of tabs; track tab.key) {
              <button
                type="button"
                (click)="setFilter(tab.key)"
                [class]="activeTab === tab.key ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer">
                {{ tab.label }}
              </button>
            }
          </div>
        </div>
      </div>

      <!-- Main Body -->
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">

        <!-- Status Notifications -->
        @if (actionMessage) {
          <div class="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <svg class="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
              </svg>
              <span>{{ actionMessage }}</span>
            </div>
            <button (click)="actionMessage = ''" class="text-emerald-600 hover:text-emerald-800">&times;</button>
          </div>
        }

        @if (errorMessage) {
          <div class="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <svg class="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <span>{{ errorMessage }}</span>
            </div>
            <button (click)="errorMessage = ''" class="text-rose-600 hover:text-rose-800">&times;</button>
          </div>
        }

        <!-- Events List -->
        @if (isLoading) {
          <div class="space-y-4">
            @for (i of [1, 2, 3]; track i) {
              <div class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs animate-pulse space-y-3">
                <div class="w-1/3 h-5 bg-slate-100 rounded"></div>
                <div class="w-1/2 h-4 bg-slate-100 rounded"></div>
              </div>
            }
          </div>
        } @else if (filteredEvents.length === 0) {
          <div class="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
              </svg>
            </div>
            <h3 class="text-base font-bold text-slate-800">No events found in this category</h3>
            <p class="text-xs text-slate-500 max-w-sm mx-auto">
              {{ activeTab === 'ALL' ? 'You have not created any events yet.' : 'There are no events with status ' + activeTab }}
            </p>
            <a
              routerLink="/organizer/events/create"
              class="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs">
              Create an Event
            </a>
          </div>
        } @else {
          <div class="space-y-4">
            @for (event of filteredEvents; track event.id) {
              <div class="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-indigo-200 transition-all">
                <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">

                  <!-- Event Metadata -->
                  <div class="space-y-2 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span
                        class="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                        [class]="getStatusBadgeClass(event.status)">
                        {{ event.status }}
                      </span>
                      <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {{ event.category }}
                      </span>
                      <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        {{ event.eventType }}
                      </span>
                    </div>

                    <h2 class="text-lg font-bold text-slate-900 hover:text-indigo-600 cursor-pointer" [routerLink]="['/events', event.id]">
                      {{ event.title }}
                    </h2>

                    <div class="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-500">
                      <div class="flex items-center gap-1.5">
                        <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                        </svg>
                        <span>{{ event.startDateTime | date:'mediumDate' }} at {{ event.startDateTime | date:'shortTime' }}</span>
                      </div>

                      <div class="flex items-center gap-1.5">
                        <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        </svg>
                        <span class="truncate max-w-xs">{{ event.location }}</span>
                      </div>

                      <div class="flex items-center gap-1.5 font-semibold text-slate-700">
                        <svg class="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                        </svg>
                        <span>{{ event.registeredCount ?? 0 }} / {{ event.capacity }} registered</span>
                      </div>
                    </div>
                  </div>

                  <!-- Actions Toolbar -->
                  <div class="flex flex-wrap items-center gap-2 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <!-- Public preview/view -->
                    <a
                      [routerLink]="['/events', event.id]"
                      class="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                      View Event
                    </a>

                    <!-- View Registrations -->
                    <button
                      type="button"
                      (click)="viewRegistrations(event)"
                      class="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition-colors cursor-pointer">
                      Registrations ({{ event.registeredCount ?? 0 }})
                    </button>

                    <!-- Edit Event -->
                    <a
                      [routerLink]="['/organizer/events', event.id, 'edit']"
                      class="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                      Edit
                    </a>

                    <!-- Publish / Unpublish Toggle -->
                    @if (event.status === 'DRAFT' || event.status === 'UNPUBLISHED') {
                      <button
                        type="button"
                        (click)="publishEvent(event.id)"
                        class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer">
                        Publish
                      </button>
                    } @else if (event.status === 'PUBLISHED') {
                      <button
                        type="button"
                        (click)="unpublishEvent(event.id)"
                        class="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition-colors cursor-pointer">
                        Unpublish
                      </button>
                    }

                    <!-- Delete Draft (Only permitted for DRAFT) -->
                    @if (event.status === 'DRAFT') {
                      <button
                        type="button"
                        (click)="deleteDraft(event.id, event.title)"
                        class="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                        title="Delete draft event">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                      </button>
                    }
                  </div>

                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- Registrations Modal -->
      @if (selectedEventForRegistrations) {
        <div class="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div class="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 class="text-xl font-bold text-slate-900">
                  Registrations for {{ selectedEventForRegistrations.title }}
                </h3>
                <p class="text-xs text-slate-500">
                  Total Attendees: {{ eventRegistrations.length }} &bull; Reserved Seats: {{ getReservedSeats() }} / {{ selectedEventForRegistrations.capacity }}
                </p>
              </div>
              <button
                type="button"
                (click)="closeRegistrationsModal()"
                class="p-2 text-slate-400 hover:text-slate-700 rounded-lg">
                &times;
              </button>
            </div>

            @if (isLoadingRegistrations) {
              <div class="py-12 text-center text-xs text-slate-500">Loading attendee list...</div>
            } @else if (eventRegistrations.length === 0) {
              <div class="py-12 text-center text-xs text-slate-500">
                No attendees have registered for this event yet.
              </div>
            } @else {
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead class="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-100">
                    <tr>
                      <th class="py-3 px-4">Attendee Name</th>
                      <th class="py-3 px-4">Email</th>
                      <th class="py-3 px-4">Tickets</th>
                      <th class="py-3 px-4">Status</th>
                      <th class="py-3 px-4">Registered At</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-slate-700">
                    @for (reg of eventRegistrations; track reg.id) {
                      <tr>
                        <td class="py-3.5 px-4 font-semibold text-slate-900">{{ reg.attendeeName }}</td>
                        <td class="py-3.5 px-4">{{ reg.attendeeEmail }}</td>
                        <td class="py-3.5 px-4 font-bold text-indigo-700">{{ reg.ticketCount || 1 }}</td>
                        <td class="py-3.5 px-4">
                          <span
                            class="px-2 py-0.5 rounded-full font-bold text-[10px]"
                            [class]="reg.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">
                            {{ reg.status }}
                          </span>
                        </td>
                        <td class="py-3.5 px-4 text-slate-500">{{ reg.registeredAt | date:'medium' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }

            <div class="pt-4 border-t border-slate-100 text-right">
              <button
                type="button"
                (click)="closeRegistrationsModal()"
                class="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold">
                Close
              </button>
            </div>
          </div>
        </div>
      }

    </div>
  `,
})
export class ManageEventsComponent implements OnInit {
  private readonly eventService = inject(EventService);

  allEvents: ApiEvent[] = [];
  filteredEvents: ApiEvent[] = [];
  isLoading = true;
  actionMessage = '';
  errorMessage = '';

  activeTab: 'ALL' | 'PUBLISHED' | 'DRAFT' | 'COMPLETED' = 'ALL';

  readonly tabs = [
    { key: 'ALL' as const, label: 'All Events' },
    { key: 'PUBLISHED' as const, label: 'Published' },
    { key: 'DRAFT' as const, label: 'Drafts' },
    { key: 'COMPLETED' as const, label: 'Completed' },
  ];

  // Registrations modal
  selectedEventForRegistrations: ApiEvent | null = null;
  eventRegistrations: ApiRegistrationResponse[] = [];
  isLoadingRegistrations = false;

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.isLoading = true;
    this.eventService.getOrganizerEvents().subscribe({
      next: (events) => {
        this.allEvents = events;
        this.applyFilter();
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.message ?? 'Failed to load events';
        this.isLoading = false;
      },
    });
  }

  setFilter(tab: 'ALL' | 'PUBLISHED' | 'DRAFT' | 'COMPLETED'): void {
    this.activeTab = tab;
    this.applyFilter();
  }

  applyFilter(): void {
    if (this.activeTab === 'ALL') {
      this.filteredEvents = [...this.allEvents];
    } else {
      this.filteredEvents = this.allEvents.filter(
        (e) => e.status?.toUpperCase() === this.activeTab
      );
    }
  }

  publishEvent(id: number): void {
    this.eventService.publishOrganizerEvent(id).subscribe({
      next: () => {
        this.actionMessage = 'Event has been published successfully!';
        this.loadEvents();
      },
      error: (err) => {
        this.errorMessage = err.message ?? 'Failed to publish event.';
      },
    });
  }

  unpublishEvent(id: number): void {
    this.eventService.unpublishOrganizerEvent(id).subscribe({
      next: () => {
        this.actionMessage = 'Event unpublished. It is no longer visible to the public.';
        this.loadEvents();
      },
      error: (err) => {
        this.errorMessage = err.message ?? 'Failed to unpublish event.';
      },
    });
  }

  deleteDraft(id: number, title: string): void {
    if (confirm(`Are you sure you want to permanently delete the draft event "${title}"?`)) {
      this.eventService.deleteOrganizerDraftEvent(id).subscribe({
        next: () => {
          this.actionMessage = 'Draft event deleted.';
          this.loadEvents();
        },
        error: (err) => {
          this.errorMessage = err.message ?? 'Failed to delete draft.';
        },
      });
    }
  }

  viewRegistrations(event: ApiEvent): void {
    this.selectedEventForRegistrations = event;
    this.isLoadingRegistrations = true;
    this.eventRegistrations = [];

    this.eventService.getOrganizerEventRegistrations(event.id).subscribe({
      next: (regs) => {
        this.eventRegistrations = regs;
        this.isLoadingRegistrations = false;
      },
      error: (err) => {
        this.errorMessage = 'Failed to load registrations.';
        this.isLoadingRegistrations = false;
      },
    });
  }

  closeRegistrationsModal(): void {
    this.selectedEventForRegistrations = null;
    this.eventRegistrations = [];
  }

  getReservedSeats(): number {
    return this.eventRegistrations
      .filter((r) => r.status === 'CONFIRMED')
      .reduce((sum, r) => sum + (r.ticketCount || 1), 0);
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
