import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../../services/event.service';
import { EventCreateUpdateDto, ApiEvent } from '../../../models/event.model';
import { PlatformInfoService } from '../../../services/platform-info.service';

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="min-h-screen bg-slate-50/60 pb-24 pt-8">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">

        <!-- Top Back Link -->
        <div class="mb-6 flex items-center justify-between">
          <a
            routerLink="/organizer/events"
            class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors group">
            <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
            </svg>
            <span>Back to My Events</span>
          </a>

          @if (isEditMode) {
            <span class="text-xs font-semibold px-3 py-1 rounded-full bg-slate-200 text-slate-700">
              Editing Event #{{ eventId }}
            </span>
          }
        </div>

        <!-- Main Form Card -->
        <div class="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-indigo-950/5 p-6 sm:p-10">

          <!-- Header -->
          <div class="border-b border-slate-100 pb-6 mb-8">
            <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {{ isEditMode ? 'Edit Event' : 'Create a New Event' }}
            </h1>
            <p class="mt-1 text-sm text-slate-500">
              Fill in the details below. You can save your progress as a draft or publish immediately to the common Evently discovery page.
            </p>
          </div>

          <!-- Alert Messages -->
          @if (errorMessage) {
            <div class="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
              <svg class="w-5 h-5 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <div>
                <p class="font-bold">Please check the form:</p>
                <p>{{ errorMessage }}</p>
                @if (platformInfoError || eventLoadError) {
                  <button
                    type="button"
                    (click)="platformInfoError ? loadPlatformInfo() : retryLoadEvent()"
                    class="mt-3 rounded-lg bg-rose-100 px-3 py-2 font-bold text-rose-800 hover:bg-rose-200">
                    Retry loading event data
                  </button>
                }
              </div>
            </div>
          }

          @if (isLoadingPlatformInfo) {
            <p role="status" aria-live="polite" class="mb-6 text-sm text-slate-500">
              Loading event configuration...
            </p>
          }
          @if (isLoadingEvent) {
            <p role="status" aria-live="polite" class="mb-6 text-sm text-slate-500">
              Loading event details...
            </p>
          }

          <form (ngSubmit)="submitForm('PUBLISHED')" novalidate class="space-y-8">

            <!-- 1. Basic Details -->
            <div class="space-y-5">
              <h2 class="text-base font-bold text-slate-900 border-l-4 border-indigo-600 pl-3">
                1. Basic Information
              </h2>

              <!-- Title -->
              <div>
                <label for="title" class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Event Title <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  [(ngModel)]="title"
                  required
                  maxlength="150"
                  placeholder="e.g. NextGen Web & AI Developer Summit 2026"
                  class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
              </div>

              <!-- Category -->
              <div>
                <label for="category" class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Category <span class="text-rose-500">*</span>
                </label>
                <select
                  id="category"
                  name="category"
                  [(ngModel)]="category"
                  class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all cursor-pointer">
                  @for (availableCategory of availableCategories; track availableCategory) {
                    <option [value]="availableCategory">{{ formatCategory(availableCategory) }}</option>
                  }
                </select>
                @if (!isLoadingPlatformInfo && !platformInfoError && availableCategories.length === 0) {
                  <p role="alert" class="mt-1 text-xs text-rose-700">No event categories are currently available.</p>
                }
              </div>

              <!-- Description -->
              <div>
                <label for="description" class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Description <span class="text-rose-500">*</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows="4"
                  [(ngModel)]="description"
                  required
                  placeholder="Provide an overview of the event, keynote speakers, agenda, and key takeaways..."
                  class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all"></textarea>
              </div>
            </div>

            <!-- 2. Date and Time -->
            <div class="space-y-5 pt-4 border-t border-slate-100">
              <h2 class="text-base font-bold text-slate-900 border-l-4 border-indigo-600 pl-3">
                2. Schedule
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label for="startDate" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Start Date <span class="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    id="startDate"
                    name="startDate"
                    [(ngModel)]="startDate"
                    required
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>

                <div>
                  <label for="startTime" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Start Time <span class="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    id="startTime"
                    name="startTime"
                    [(ngModel)]="startTime"
                    required
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>

                <div>
                  <label for="endDate" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    End Date <span class="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="date"
                    id="endDate"
                    name="endDate"
                    [(ngModel)]="endDate"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>

                <div>
                  <label for="endTime" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    End Time <span class="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="time"
                    id="endTime"
                    name="endTime"
                    [(ngModel)]="endTime"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>
              </div>
            </div>

            <!-- 3. Format, Location & Capacity -->
            <div class="space-y-5 pt-4 border-t border-slate-100">
              <h2 class="text-base font-bold text-slate-900 border-l-4 border-indigo-600 pl-3">
                3. Venue & Format
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label for="eventType" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Event Format <span class="text-rose-500">*</span>
                  </label>
                  <select
                    id="eventType"
                    name="eventType"
                    [(ngModel)]="eventType"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all cursor-pointer">
                    <option value="PHYSICAL">In-Person (Physical)</option>
                    <option value="ONLINE">Virtual (Online)</option>
                    <option value="HYBRID">Hybrid (Both)</option>
                  </select>
                </div>

                <div>
                  <label for="capacity" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Total Capacity (Seats) <span class="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    id="capacity"
                    name="capacity"
                    [(ngModel)]="capacity"
                    required
                    min="1"
                    placeholder="e.g. 150"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>

                <div>
                  <label for="ticketPrice" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Ticket Price
                  </label>
                  <input
                    type="number"
                    id="ticketPrice"
                    name="ticketPrice"
                    [(ngModel)]="ticketPrice"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                  <p class="mt-1 text-xs text-slate-500">Enter 0 for a free event. Leave blank if the price is not set.</p>
                </div>
                <div>
                  <label for="ticketCurrency" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Price Currency
                  </label>
                  <select
                    id="ticketCurrency"
                    name="ticketCurrency"
                    [(ngModel)]="ticketCurrency"
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all cursor-pointer">
                    <option value="LKR">LKR — Sri Lankan Rupee</option>
                    <option value="USD">USD — Legacy price</option>
                  </select>
                  <p class="mt-1 text-xs text-slate-500">
                    PayHere checkout accepts LKR only. Existing USD prices remain unchanged until you explicitly update the currency and price.
                  </p>
                </div>
              </div>

              <div>
                <label for="location" class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Venue / Location Address <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  id="location"
                  name="location"
                  [(ngModel)]="location"
                  required
                  placeholder="e.g. Grand Ballroom, 450 Mission St, San Francisco, CA or 'Online via Zoom'"
                  class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
              </div>

              @if (eventType === 'ONLINE' || eventType === 'HYBRID') {
                <div>
                  <label for="meetingLink" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Online Meeting Link <span class="text-indigo-600 font-normal">(Shared with registered attendees)</span>
                  </label>
                  <input
                    type="url"
                    id="meetingLink"
                    name="meetingLink"
                    [(ngModel)]="onlineMeetingLink"
                    placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                    class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
                </div>
              }
            </div>

            <!-- 4. Poster Image -->
            <div class="space-y-4 pt-4 border-t border-slate-100">
              <h2 class="text-base font-bold text-slate-900 border-l-4 border-indigo-600 pl-3">
                4. Event Poster
              </h2>

              <div>
                <label for="posterUrl" class="block text-sm font-semibold text-slate-700 mb-1.5">
                  Image URL <span class="text-slate-400 font-normal">(Direct image link or leave blank for category preset)</span>
                </label>
                <input
                  type="url"
                  id="posterUrl"
                  name="posterUrl"
                  [(ngModel)]="posterUrl"
                  placeholder="https://images.unsplash.com/..."
                  class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
              </div>

              @if (posterUrl) {
                <div class="mt-3">
                  <p class="text-xs font-semibold text-slate-500 mb-2">Poster Preview:</p>
                  <div class="h-44 w-full sm:w-80 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img [src]="posterUrl" alt="Poster preview" class="w-full h-full object-cover" />
                  </div>
                </div>
              }
            </div>

            <!-- Form Actions -->
            <div class="pt-8 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
              <a
                routerLink="/organizer/events"
                class="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 text-center hover:bg-slate-50 transition-colors">
                Cancel
              </a>

              <button
                type="button"
                (click)="submitForm('DRAFT')"
                [disabled]="!canSubmit"
                class="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-all disabled:opacity-50">
                Save as Draft
              </button>

              <button
                type="submit"
                [disabled]="!canSubmit"
                class="w-full sm:w-auto px-7 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold shadow-sm hover:shadow transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                @if (isSubmitting) {
                  <svg class="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  <span>Saving...</span>
                } @else {
                  <span>{{ isEditMode ? 'Update & Publish' : 'Publish Event' }}</span>
                }
              </button>
            </div>
          </form>

        </div>
      </div>
    </div>
  `,
})
export class EventFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventService = inject(EventService);
  private readonly platformInfo = inject(PlatformInfoService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  isEditMode = false;
  eventId: number | null = null;
  isSubmitting = false;
  errorMessage = '';
  platformInfoError = false;
  eventLoadError = false;
  isLoadingPlatformInfo = false;
  isLoadingEvent = false;

  // Form Fields
  title = '';
  category: EventCreateUpdateDto['category'] = 'TECHNOLOGY';
  availableCategories: string[] = [];
  description = '';
  startDate = '';
  startTime = '09:00';
  endDate = '';
  endTime = '17:00';
  eventType: 'PHYSICAL' | 'ONLINE' | 'HYBRID' = 'PHYSICAL';
  location = '';
  onlineMeetingLink = '';
  capacity = 100;
  ticketPrice: number | null = 0;
  ticketCurrency: 'LKR' | 'USD' = 'LKR';
  posterUrl = '';

  get canSubmit(): boolean {
    return !this.isSubmitting
      && !this.isLoadingPlatformInfo
      && !this.isLoadingEvent
      && !this.platformInfoError
      && !this.eventLoadError
      && this.availableCategories.length > 0;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.isEditMode = true;
      this.eventId = Number(idParam);
    } else {
      // Set default start date to next week
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      this.startDate = nextWeek.toISOString().slice(0, 10);
    }

    this.loadPlatformInfo();
    if (this.eventId !== null) {
      this.loadExistingEvent(this.eventId);
    }
  }

  loadPlatformInfo(): void {
    if (this.isLoadingPlatformInfo) return;
    this.isLoadingPlatformInfo = true;
    this.platformInfoError = false;
    this.errorMessage = '';
    this.platformInfo.getInfo().subscribe({
      next: (info) => {
        this.availableCategories = info.categories;
        if (this.isEditMode && !this.availableCategories.includes(this.category)) {
          this.availableCategories = [...this.availableCategories, this.category];
        }
        if (!this.isEditMode && !this.availableCategories.includes(this.category) && this.availableCategories.length) {
          this.category = this.availableCategories[0] as EventCreateUpdateDto['category'];
        }
        this.isLoadingPlatformInfo = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.platformInfoError = true;
        this.isLoadingPlatformInfo = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  loadExistingEvent(id: number): void {
    if (this.isLoadingEvent) return;
    this.isLoadingEvent = true;
    this.eventLoadError = false;
    this.errorMessage = '';
    this.eventService.getOrganizerEventById(id).subscribe({
      next: (event: ApiEvent) => {
        this.title = event.title;
        this.category = event.category;
        if (!this.availableCategories.includes(event.category)) {
          this.availableCategories = [...this.availableCategories, event.category];
        }
        this.description = event.description;
        this.location = event.location;
        this.capacity = event.capacity;
        this.ticketPrice = event.ticketPrice ?? null;
        this.ticketCurrency = event.ticketCurrency === 'LKR' ? 'LKR' : 'USD';
        this.eventType = event.eventType ?? 'PHYSICAL';
        this.onlineMeetingLink = event.onlineMeetingLink ?? '';
        this.posterUrl = event.posterUrl ?? '';

        if (event.startDateTime) {
          this.startDate = event.startDateTime.slice(0, 10);
          this.startTime = event.startDateTime.slice(11, 16);
        }

        if (event.endDateTime) {
          this.endDate = event.endDateTime.slice(0, 10);
          this.endTime = event.endDateTime.slice(11, 16);
        }
        this.isLoadingEvent = false;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        this.errorMessage = 'Failed to load event details.';
        this.eventLoadError = true;
        this.isLoadingEvent = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  retryLoadEvent(): void {
    if (this.eventId !== null) {
      this.loadExistingEvent(this.eventId);
    }
  }

  formatCategory(category: string): string {
    return category.replaceAll('_', ' ').toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  submitForm(targetStatus: 'DRAFT' | 'PUBLISHED'): void {
    if (!this.canSubmit) return;
    this.errorMessage = '';

    // Validation
    if (!this.title.trim()) {
      this.errorMessage = 'Event title is required.';
      return;
    }
    if (!this.description.trim()) {
      this.errorMessage = 'Event description is required.';
      return;
    }
    if (!this.startDate || !this.startTime) {
      this.errorMessage = 'Event start date and start time are required.';
      return;
    }
    if (!this.location.trim()) {
      this.errorMessage = 'Location or venue address is required.';
      return;
    }
    if (!this.capacity || this.capacity <= 0) {
      this.errorMessage = 'Capacity must be a positive number of seats.';
      return;
    }
    if (this.ticketPrice !== null && (
      !Number.isFinite(this.ticketPrice)
      || this.ticketPrice < 0
      || Math.round(this.ticketPrice * 100) !== this.ticketPrice * 100
    )) {
      this.errorMessage = 'Ticket price must be zero or a positive amount with up to two decimal places.';
      return;
    }

    const startIso = `${this.startDate}T${this.startTime}:00`;
    let endIso: string | undefined = undefined;

    if (this.endDate && this.endTime) {
      endIso = `${this.endDate}T${this.endTime}:00`;
      const startD = new Date(startIso);
      const endD = new Date(endIso);
      if (endD <= startD) {
        this.errorMessage = 'End date and time must be after the start date and time.';
        return;
      }
    }

    const payload: EventCreateUpdateDto = {
      title: this.title.trim(),
      description: this.description.trim(),
      category: this.category,
      startDateTime: startIso,
      endDateTime: endIso,
      location: this.location.trim(),
      eventType: this.eventType,
      onlineMeetingLink: this.onlineMeetingLink.trim() || undefined,
      posterUrl: this.posterUrl.trim() || undefined,
      capacity: Number(this.capacity),
      ticketPrice: this.ticketPrice === null ? null : Number(this.ticketPrice),
      ticketCurrency: this.ticketCurrency,
      status: targetStatus,
    };

    this.isSubmitting = true;

    if (this.isEditMode && this.eventId) {
      this.eventService.updateOrganizerEvent(this.eventId, payload).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.changeDetector.markForCheck();
          this.router.navigate(['/organizer/events']);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.errorMessage = err.message ?? 'Failed to update event.';
          this.changeDetector.markForCheck();
        },
      });
    } else {
      this.eventService.createOrganizerEvent(payload).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.changeDetector.markForCheck();
          this.router.navigate(['/organizer/events']);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.errorMessage = err.message ?? 'Failed to create event.';
          this.changeDetector.markForCheck();
        },
      });
    }
  }
}
