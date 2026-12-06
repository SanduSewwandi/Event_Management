import { Component, DestroyRef, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../services/event.service';
import { EventItem, CategoryItem } from '../../models/event.model';
import { EventCardComponent } from '../../components/event-card/event-card';
import { PlatformAnnouncement } from '../../models/admin.model';
import { PlatformInfoService } from '../../services/platform-info.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, EventCardComponent],
  template: `
    <div class="space-y-16 sm:space-y-24 pb-20">
      @if (announcements.length) {
        <section aria-label="Platform announcements" class="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
          @for (announcement of announcements; track announcement.id) {
            <div class="mb-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
              <span class="font-semibold">Evently announcement:</span> {{ announcement.message }}
            </div>
          }
        </section>
      }
      @if (announcementLoading && !announcements.length) {
        <p role="status" class="mx-auto max-w-7xl px-4 pt-3 text-xs text-slate-500 sm:px-6 lg:px-8">
          Loading announcements...
        </p>
      }
      @if (announcementError) {
        <div class="mx-auto max-w-7xl px-4 pt-3 text-xs text-amber-800 sm:px-6 lg:px-8" role="status">
          <span>{{ announcementError }}</span>
          <button type="button" class="ml-2 font-semibold underline" (click)="loadAnnouncements()">Retry announcements</button>
        </div>
      }
      @if (platformInfoError) {
        <div class="mx-auto max-w-7xl px-4 pt-3 text-xs text-amber-800 sm:px-6 lg:px-8" role="status">
          <span>{{ platformInfoError }}</span>
          <button type="button" class="ml-2 font-semibold underline" (click)="loadPlatformInfo()">Retry categories</button>
        </div>
      }
      <!-- HERO SECTION -->
      <section class="relative pt-12 sm:pt-20 pb-14 sm:pb-24 overflow-hidden bg-gradient-to-b from-indigo-50/60 via-white to-white border-b border-slate-100">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <!-- Badge -->
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/70 text-indigo-700 text-xs sm:text-sm font-semibold mb-6 shadow-2xs">
            <span class="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" aria-hidden="true"></span>
            <span>Discover top-tier experiences happening worldwide</span>
          </div>

          <!-- Main Headline -->
          <h1 class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight sm:leading-none">
            Discover Events That <span class="text-indigo-600">Inspire You</span>
          </h1>

          <!-- Description -->
          <p class="mt-5 text-base sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Connect with thriving communities, learn cutting-edge skills, and experience unforgettable live and virtual gatherings.
          </p>

          <!-- SEARCH FORM CARD -->
          <div class="mt-10 max-w-4xl mx-auto">
            <form 
              (ngSubmit)="onSearchSubmit()" 
              role="search"
              aria-label="Event search"
              class="bg-white rounded-2xl sm:rounded-2xl p-3 sm:p-4 shadow-lg shadow-indigo-950/5 border border-slate-200/80 flex flex-col md:flex-row gap-3">
              
              <!-- Title / Keyword Search Input -->
              <div class="flex-1 relative flex items-center">
                <div class="absolute left-3.5 text-slate-400 pointer-events-none">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                  </svg>
                </div>
                <input 
                  type="text" 
                  name="searchTitle"
                  [(ngModel)]="searchTitle"
                  (ngModelChange)="applyFilters()"
                  aria-label="Search event title, speaker, or keyword"
                  placeholder="Search event title, speaker, or keyword..." 
                  class="w-full pl-11 pr-4 py-3 text-sm text-slate-800 placeholder-slate-400 bg-slate-50/70 hover:bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
              </div>

              <!-- Location Search Input -->
              <div class="flex-1 relative flex items-center">
                <div class="absolute left-3.5 text-slate-400 pointer-events-none">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                  </svg>
                </div>
                <input 
                  type="text" 
                  name="searchLocation"
                  [(ngModel)]="searchLocation"
                  (ngModelChange)="applyFilters()"
                  aria-label="Filter events by city, state, or location"
                  placeholder="City, state, or 'Online'..." 
                  class="w-full pl-11 pr-4 py-3 text-sm text-slate-800 placeholder-slate-400 bg-slate-50/70 hover:bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" />
              </div>

              <!-- Category Select Dropdown -->
              <div class="relative md:w-48 flex items-center">
                <select
                  name="selectedCategory"
                  [(ngModel)]="selectedCategory"
                  (ngModelChange)="onCategorySelect($event)"
                  aria-label="Filter events by category"
                  class="w-full px-3.5 py-3 text-sm text-slate-800 bg-slate-50/70 hover:bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none transition-all cursor-pointer">
                  @for (cat of categories; track cat.id) {
                    <option [value]="cat.name">{{ cat.name }} Events</option>
                  }
                </select>
              </div>

              <!-- Submit Button -->
              <button 
                type="submit" 
                class="w-full md:w-auto px-7 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm transition-all shadow-sm hover:shadow cursor-pointer flex items-center justify-center gap-2 shrink-0">
                <span>Search</span>
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                </svg>
              </button>
            </form>

            <!-- Quick filter tag chips -->
            <div class="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
              <span class="font-medium text-slate-400">Quick suggestions:</span>
              <button 
                type="button" 
                (click)="onCategorySelect('Technology')" 
                class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer">
                Technology
              </button>
              <button 
                type="button" 
                (click)="onCategorySelect('Music')" 
                class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer">
                Music
              </button>
              <button 
                type="button" 
                (click)="onCategorySelect('Business')" 
                class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer">
                Business
              </button>
              <button 
                type="button" 
                (click)="onCategorySelect('Education')" 
                class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer">
                Education
              </button>
              <button 
                type="button" 
                (click)="onCategorySelect('Sports')" 
                class="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors cursor-pointer">
                Sports
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- POPULAR CATEGORIES SECTION -->
      <section id="categories" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="text-center max-w-2xl mx-auto mb-10">
          <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Popular Event Categories
          </h2>
          <p class="mt-2 text-sm sm:text-base text-slate-600">
            Filter handpicked experiences curated across leading fields and passions.
          </p>
        </div>

        <!-- Category Pills / Cards -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          @for (cat of categories; track cat.id) {
            <button
              type="button"
              (click)="onCategorySelect(cat.name)"
              [attr.aria-pressed]="selectedCategory === cat.name"
              class="group p-4 rounded-2xl border text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-2"
              [class]="selectedCategory === cat.name 
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20' 
                : 'bg-white text-slate-700 border-slate-200/80 hover:border-indigo-300 hover:shadow-xs'">
              
              <!-- Category Icon -->
              <div 
                class="w-11 h-11 rounded-xl flex items-center justify-center transition-colors"
                [class]="selectedCategory === cat.name 
                  ? 'bg-white/20 text-white' 
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'">
                @if (cat.name === 'All') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path>
                  </svg>
                } @else if (cat.name === 'Technology') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                  </svg>
                } @else if (cat.name === 'Music') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"></path>
                  </svg>
                } @else if (cat.name === 'Business') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                  </svg>
                } @else if (cat.name === 'Education') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l9-5-9-5-9 5 9 5z"></path>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"></path>
                  </svg>
                } @else if (cat.name === 'Sports') {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                  </svg>
                } @else {
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"></path>
                  </svg>
                }
              </div>

              <!-- Category Name -->
              <span class="text-sm font-semibold tracking-tight">{{ cat.name }}</span>

              <!-- Count Badge -->
              <span 
                class="text-xs px-2 py-0.5 rounded-full font-medium"
                [class]="selectedCategory === cat.name 
                  ? 'bg-white/20 text-white' 
                  : 'bg-slate-100 text-slate-500'">
                {{ cat.count }} events
              </span>
            </button>
          }
        </div>
      </section>

      <!-- FEATURED UPCOMING EVENTS SECTION -->
      <section id="explore-events" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Featured Upcoming Events
              </h2>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {{ filteredEvents.length }} {{ filteredEvents.length === 1 ? 'event' : 'events' }}
              </span>
            </div>
            <p class="mt-1 text-sm sm:text-base text-slate-600">
              Handpicked top gatherings happening near you and online.
            </p>
          </div>

          <!-- Active filters / Reset button if filtered -->
          @if (searchTitle || searchLocation || selectedCategory !== 'All') {
            <button 
              type="button" 
              (click)="resetFilters()"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50/70 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200 transition-colors cursor-pointer self-start sm:self-auto">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
              <span>Reset all filters</span>
            </button>
          }
        </div>

        <!-- Active Filter summary chips -->
        @if (searchTitle || searchLocation || selectedCategory !== 'All') {
          <div class="mb-6 flex flex-wrap items-center gap-2">
            <span class="text-xs text-slate-500">Active filters:</span>
            @if (selectedCategory !== 'All') {
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                Category: {{ selectedCategory }}
                <button 
                  type="button" 
                  (click)="onCategorySelect('All')" 
                  aria-label="Remove category filter"
                  class="hover:text-indigo-950 font-bold ml-1 cursor-pointer">&times;</button>
              </span>
            }
            @if (searchTitle) {
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                Keyword: "{{ searchTitle }}"
                <button 
                  type="button" 
                  (click)="searchTitle = ''; applyFilters()" 
                  aria-label="Clear keyword search"
                  class="hover:text-slate-900 font-bold ml-1 cursor-pointer">&times;</button>
              </span>
            }
            @if (searchLocation) {
              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                Location: "{{ searchLocation }}"
                <button 
                  type="button" 
                  (click)="searchLocation = ''; applyFilters()" 
                  aria-label="Clear location filter"
                  class="hover:text-slate-900 font-bold ml-1 cursor-pointer">&times;</button>
              </span>
            }
          </div>
        }

        <!-- LOADING STATE -->
        @if (loading) {
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
            @for (n of [1,2,3,4]; track n) {
              <div class="bg-white rounded-3xl border border-slate-200/80 overflow-hidden animate-pulse">
                <div class="h-48 bg-slate-200"></div>
                <div class="p-5 space-y-3">
                  <div class="h-3 bg-slate-200 rounded w-1/3"></div>
                  <div class="h-4 bg-slate-200 rounded w-3/4"></div>
                  <div class="h-3 bg-slate-200 rounded w-1/2"></div>
                </div>
              </div>
            }
          </div>
        }

        <!-- ERROR STATE -->
        @else if (error) {
          <div class="bg-rose-50 rounded-3xl border border-rose-200 p-10 text-center max-w-xl mx-auto my-8">
            <div class="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
              </svg>
            </div>
            <h3 class="text-lg font-bold text-rose-900">Could not load events</h3>
            <p class="text-rose-700 text-sm mt-2 leading-relaxed">
              {{ eventErrorMessage }}
            </p>
            <button 
              type="button" 
              (click)="loadEvents()"
              class="mt-5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition-all shadow-sm cursor-pointer">
              Retry
            </button>
          </div>
        }

        <!-- EVENTS GRID -->
        @else if (filteredEvents.length > 0) {
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
            @for (item of filteredEvents; track item.id) {
              <app-event-card [event]="item"></app-event-card>
            }
          </div>
        } @else {
          <!-- EMPTY STATE -->
          <div class="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center max-w-xl mx-auto my-8">
            <div class="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-4">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path>
              </svg>
            </div>
            <h3 class="text-xl font-bold text-slate-900">No events found</h3>
            <p class="text-slate-500 text-sm mt-2 max-w-md mx-auto leading-relaxed">
              We couldn't find any events matching your search criteria. Try modifying your search keywords or resetting your category filter.
            </p>
            <button 
              type="button" 
              (click)="resetFilters()"
              class="mt-6 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all shadow-sm cursor-pointer">
              Clear Filters &amp; Show All Events
            </button>
          </div>
        }
      </section>
    </div>
  `,
})
export class HomeComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformInfo = inject(PlatformInfoService);

  searchTitle = '';
  searchLocation = '';
  selectedCategory = 'All';

  categories: CategoryItem[] = [];
  announcements: PlatformAnnouncement[] = [];
  announcementError = '';
  announcementLoading = false;
  platformInfoError = '';
  platformInfoLoading = false;
  private enabledCategoryNames: Set<string> | null = null;
  filteredEvents: EventItem[] = [];
  allEventsCount = 0;
  eventErrorMessage = '';

  loading = false;
  error = false;
  private eventLoadId = 0;
  private eventRequest?: Subscription;

  ngOnInit(): void {
    this.categories = this.filterCategories(this.eventService.getCategories());
    this.loadPlatformInfo();
    this.loadAnnouncements();
    this.loadEvents('All');
  }

  loadPlatformInfo(): void {
    this.platformInfoLoading = true;
    this.platformInfoError = '';
    this.cdr.markForCheck();
    this.platformInfo.getInfo().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (info) => {
        this.enabledCategoryNames = new Set(info.categories);
        this.categories = this.filterCategories(this.eventService.getCategories());
        if (!this.categories.some((category) => category.name === this.selectedCategory)) {
          this.selectedCategory = 'All';
          this.loadEvents('All');
        }
        this.platformInfoLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: Error) => {
        this.platformInfoLoading = false;
        this.platformInfoError = error.message || 'Unable to load event categories.';
        this.cdr.markForCheck();
      },
    });
  }

  loadAnnouncements(): void {
    this.announcementLoading = true;
    this.announcementError = '';
    this.cdr.markForCheck();
    this.platformInfo.getAnnouncements().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (announcements) => {
        this.announcements = announcements;
        this.announcementLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: Error) => {
        this.announcementLoading = false;
        this.announcementError = error.message || 'Unable to load announcements.';
        this.cdr.markForCheck();
      },
    });
  }

  loadEvents(category = this.selectedCategory): void {
    const requestId = ++this.eventLoadId;
    this.loading = true;
    this.error = false;
    this.eventErrorMessage = '';
    this.cdr.markForCheck();
    this.eventRequest?.unsubscribe();
    this.eventRequest = this.eventService
      .fetchEvents(category)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (events) => {
        if (requestId !== this.eventLoadId) return;
        this.loading = false;
        this.categories = this.filterCategories(this.eventService.getCategories());
        if (category === 'All') this.allEventsCount = events.length;
        this.applyFilters();
        this.cdr.markForCheck();
      },
      error: (err) => {
        if (requestId !== this.eventLoadId) return;
        console.error('[HomeComponent] Failed to load events:', err);
        this.loading = false;
        this.error = true;
        this.eventErrorMessage = this.getErrorMessage(err);
        this.cdr.markForCheck();
      },
      });
  }

  applyFilters(): void {
    this.filteredEvents = this.eventService.searchEvents(
      this.searchTitle,
      this.searchLocation,
      this.selectedCategory
    );
  }

  onSearchSubmit(): void {
    this.applyFilters();
    const element = document.getElementById('explore-events');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }

  onCategorySelect(categoryName: string): void {
    this.selectedCategory = categoryName;
    this.loadEvents(categoryName);
  }

  resetFilters(): void {
    this.searchTitle = '';
    this.searchLocation = '';
    this.selectedCategory = 'All';
    this.loadEvents('All');
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
        return body.message;
      }
    }
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 0) {
      return 'Cannot connect to the backend. Please ensure the Spring Boot server is running on port 8084.';
    }
    return 'Unable to load events. Please try again.';
  }

  private filterCategories(categories: CategoryItem[]): CategoryItem[] {
    if (!this.enabledCategoryNames) return categories;
    return categories.filter((category) => category.name === 'All'
      || this.enabledCategoryNames?.has(category.name === 'Art & Culture'
        ? 'ART_AND_CULTURE'
        : category.name.toUpperCase()));
  }
}
