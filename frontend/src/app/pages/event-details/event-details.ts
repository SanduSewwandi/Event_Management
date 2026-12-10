import { Component, DestroyRef, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventService } from '../../services/event.service';
import { EventItem } from '../../models/event.model';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ReportApiService } from '../../services/report-api.service';

@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="min-h-screen bg-slate-50/50 pb-20">
      <!-- Breadcrumb Bar -->
      <div class="bg-white border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs sm:text-sm text-slate-500">
            <a routerLink="/" class="hover:text-indigo-600 transition-colors">Home</a>
            <span aria-hidden="true" class="text-slate-300">/</span>
            <a routerLink="/events" class="hover:text-indigo-600 transition-colors">Events</a>
            <span aria-hidden="true" class="text-slate-300">/</span>
            <span class="text-slate-900 font-medium truncate max-w-xs sm:max-w-md">
              {{ event ? event.title : 'Event Not Found' }}
            </span>
          </nav>
        </div>
      </div>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <!-- Back Navigation Button -->
        <a 
          routerLink="/" 
          class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-6 transition-colors group">
          <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
          </svg>
          <span>Back to all events</span>
        </a>

        <!-- LOADING STATE -->
        @if (loading) {
          <div class="space-y-8 animate-pulse">
            <div class="w-full h-72 sm:h-96 rounded-3xl bg-slate-200"></div>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div class="lg:col-span-2 space-y-4">
                <div class="h-6 bg-slate-200 rounded w-1/2"></div>
                <div class="h-4 bg-slate-200 rounded w-full"></div>
                <div class="h-4 bg-slate-200 rounded w-3/4"></div>
              </div>
              <div class="h-64 bg-slate-200 rounded-3xl"></div>
            </div>
          </div>
        }

        <!-- EVENT DETAILS VIEW (IF FOUND) -->
        @else if (event) {
          <div class="space-y-8 sm:space-y-12">
            <!-- Event Hero Banner Image Card -->
            <div class="relative w-full h-72 sm:h-96 md:h-[460px] rounded-3xl overflow-hidden bg-slate-900 border border-slate-200 shadow-md">
              <img 
                [src]="event.imageUrl" 
                [alt]="event.title" 
                class="w-full h-full object-cover" />
              
              <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent"></div>

              <!-- Top floating badges -->
              <div class="absolute top-4 left-4 sm:top-6 sm:left-6 flex flex-wrap items-center gap-2">
                <span 
                  class="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md shadow-sm"
                  [class]="getCategoryBadgeClass(event.category)">
                  {{ event.category }}
                </span>
              </div>

              <!-- Bottom overlay details on banner -->
              <div class="absolute bottom-4 left-4 right-4 sm:bottom-8 sm:left-8 sm:right-8 text-white">
                <p class="text-xs sm:text-sm font-semibold tracking-wider text-indigo-300 uppercase mb-2">
                  Organized by {{ event.organizer }}
                </p>
                <h1 class="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-4xl">
                  {{ event.title }}
                </h1>
              </div>
            </div>

            <!-- Main Content + Sidebar Layout -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8 sm:gap-12 items-start">
              
              <!-- LEFT / MAIN COLUMN -->
              <div class="lg:col-span-2 space-y-8 sm:space-y-10">
                
                <!-- Quick Info Metrics Cards -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <!-- Date & Time -->
                  <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-start gap-3.5">
                    <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                      </svg>
                    </div>
                    <div>
                      <h2 class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Date &amp; Time</h2>
                      <p class="text-sm font-bold text-slate-900 mt-0.5">{{ event.date }}</p>
                      <p class="text-xs text-slate-600 mt-0.5">{{ event.time }}</p>
                    </div>
                  </div>

                  <!-- Location & Venue -->
                  <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-start gap-3.5">
                    <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                    </div>
                    <div>
                      <h2 class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Location</h2>
                      <p class="text-sm font-bold text-slate-900 mt-0.5">{{ event.venueName }}</p>
                      <p class="text-xs text-slate-600 mt-0.5">{{ event.location }}</p>
                    </div>
                  </div>

                  <!-- Capacity -->
                  <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-start gap-3.5">
                    <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path>
                      </svg>
                    </div>
                    <div>
                      <h2 class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Attendance</h2>
                      <p class="text-sm font-bold text-slate-900 mt-0.5">{{ event.capacity ? event.capacity + ' Max Capacity' : 'General Admission' }}</p>
                      @if (event.availableSeats !== undefined) {
                        <p class="text-xs font-medium mt-0.5" [class]="event.availableSeats > 0 ? 'text-emerald-600' : 'text-rose-600'">
                          {{ event.availableSeats > 0 ? event.availableSeats + ' spots available' : 'Sold out' }}
                        </p>
                      } @else {
                        <p class="text-xs text-slate-500 font-medium mt-0.5">Availability unavailable</p>
                      }
                    </div>
                  </div>
                </div>

                <!-- About the Event Section -->
                <section class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
                  <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    About This Event
                  </h2>
                  <p class="text-slate-600 text-base sm:text-lg leading-relaxed">
                    {{ event.description }}
                  </p>
                  <p class="text-slate-600 text-sm sm:text-base leading-relaxed pt-2">
                    Join this curated experience brought to you by {{ event.organizer }}. Whether you are participating in-person at {{ event.venueName }} or connecting with peers, this event brings together top leaders, cutting-edge insights, and hands-on networking opportunities.
                  </p>
                </section>

                <!-- What You'll Experience Section -->
                <section class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-5">
                  <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    What to Expect
                  </h2>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                      </div>
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">Expert Keynotes</h3>
                        <p class="text-xs text-slate-500 mt-1">Direct insights and tactical sessions from industry leaders.</p>
                      </div>
                    </div>

                    <div class="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        </svg>
                      </div>
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">Community Networking</h3>
                        <p class="text-xs text-slate-500 mt-1">Connect with ambitious peers, mentors, and prospective collaborators.</p>
                      </div>
                    </div>

                    <div class="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                      </div>
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">Access Pass &amp; Resources</h3>
                        <p class="text-xs text-slate-500 mt-1">Event recordings, presentation slides, and exclusive follow-up resources.</p>
                      </div>
                    </div>

                    <div class="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
                        </svg>
                      </div>
                      <div>
                        <h3 class="text-sm font-bold text-slate-900">Live Q&amp;A Sessions</h3>
                        <p class="text-xs text-slate-500 mt-1">Directly ask your most pressing questions during interactive breakout sessions.</p>
                      </div>
                    </div>
                  </div>
                </section>

                <!-- Venue & Directions Section -->
                <section class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
                  <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Venue &amp; Directions
                  </h2>
                  <div class="flex items-start gap-3 pt-2">
                    <div class="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <svg class="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path>
                      </svg>
                    </div>
                    <div>
                      <p class="font-bold text-slate-900">{{ event.venueName }}</p>
                      <p class="text-sm text-slate-600">{{ event.location }}</p>
                      <p class="text-xs text-slate-400 mt-1">Detailed check-in instructions and calendar invitations are sent upon registration.</p>
                    </div>
                  </div>
                </section>
              </div>

              <!-- RIGHT / SIDEBAR TICKET & REGISTRATION CARD -->
              <aside class="lg:col-span-1 lg:sticky lg:top-28 space-y-6">
                <div class="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-lg shadow-indigo-950/5 space-y-6">
                  <!-- Pricing Header -->
                  <div class="border-b border-slate-100 pb-5">
                    <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Admission</span>
                    <div class="flex items-baseline gap-2 mt-1">
                      <span class="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                        {{ event.price }}
                      </span>
                      <span class="text-xs text-slate-500 font-medium">/ person</span>
                    </div>
                    @if (event.ticketPrice != null && event.ticketPrice > 0 && event.ticketCurrency !== 'LKR') {
                      <p class="mt-2 text-xs leading-relaxed text-amber-800" role="note">
                        This is a legacy non-LKR price and cannot be paid online. Ask the organizer to update the event price to LKR.
                      </p>
                    }
                  </div>

                  <!-- Registration Action Button (navigates to registration page) -->
                  @if (event.availableSeats === 0) {
                    <span class="w-full py-4 px-6 rounded-2xl bg-slate-200 text-slate-500 font-bold text-sm sm:text-base text-center">
                      Sold Out
                    </span>
                  } @else {
                    <a
                      [routerLink]="['/events', event.id, 'register']"
                      class="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-sm sm:text-base transition-all shadow-md hover:shadow-indigo-600/25 cursor-pointer flex items-center justify-center gap-2 group">
                      <span>Register Now</span>
                      <svg class="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                      </svg>
                    </a>
                  }

                  <!-- Card Benefits Checklist -->
                  <div class="space-y-2.5 pt-2 text-xs text-slate-600 border-t border-slate-100">
                    <div class="flex items-center gap-2">
                      <svg class="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                      </svg>
                      <span>Instant digital ticket delivery</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <svg class="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                      </svg>
                      <span>Verified organizer event pass</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <svg class="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                      </svg>
                      <span>Free cancellation up to 48h prior</span>
                    </div>
                  </div>

                  <!-- Host Info Pill -->
                  <div class="pt-4 border-t border-slate-100 flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 text-sm">
                      {{ event.organizer.charAt(0) }}
                    </div>
                    <div class="truncate">
                      <span class="text-xs text-slate-400 block font-medium">Hosted by</span>
                      <span class="text-sm font-semibold text-slate-900 truncate block">{{ event.organizer }}</span>
                    </div>
                  </div>
                  <div class="border-t border-slate-100 pt-4">
                      @if (auth.isLoggedIn()) {
                        @if (reportSubmitted) {
                          <p role="status" class="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">Thank you. Your report was sent to the moderation team.</p>
                        } @else {
                          @if (reportError) { <p role="alert" class="mb-2 text-xs text-rose-700">{{ reportError }}</p> }
                          @if (!showReportForm) {
                            <button type="button" (click)="showReportForm = true" class="text-xs font-semibold text-slate-500 underline hover:text-indigo-700">
                              Report this event or organizer
                            </button>
                          } @else {
                            <form (ngSubmit)="submitReport()" class="space-y-2">
                              <label for="report-target" class="sr-only">Report target</label>
                              <select id="report-target" name="reportTarget" [(ngModel)]="reportTarget"
                                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                                <option value="EVENT">This event</option>
                                @if (event.organizerId) { <option value="ORGANIZER">This organizer</option> }
                              </select>
                              <label for="report-reason" class="sr-only">Report reason</label>
                              <input id="report-reason" name="reportReason" [(ngModel)]="reportReason" required maxlength="150"
                                placeholder="Brief reason for reporting"
                                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                              <label for="report-details" class="sr-only">Additional report details</label>
                              <textarea id="report-details" name="reportDetails" [(ngModel)]="reportDetails" maxlength="2000" rows="2"
                                placeholder="Additional details (optional)"
                                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"></textarea>
                              <div class="flex gap-2">
                                <button type="submit" [disabled]="reportSubmitting || !reportReason.trim()"
                                  class="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                                  {{ reportSubmitting ? 'Sending…' : 'Submit report' }}
                                </button>
                                <button type="button" (click)="showReportForm = false" class="rounded-lg border px-3 py-2 text-xs">Cancel</button>
                              </div>
                            </form>
                          }
                        }
                      } @else {
                        <a routerLink="/login" class="text-xs font-semibold text-slate-500 underline hover:text-indigo-700">
                          Sign in to report this event or organizer
                        </a>
                      }
                  </div>
                </div>
              </aside>

            </div>
          </div>
        } @else if (loadError) {
          <div class="max-w-xl mx-auto my-16 bg-rose-50 rounded-3xl border border-rose-200 p-8 text-center">
            <h1 class="text-xl font-bold text-rose-900">Unable to load this event</h1>
            <p role="alert" class="text-sm text-rose-700 mt-2">{{ loadError }}</p>
            <button type="button" (click)="retryLoadEvent()" class="mt-5 px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm">
              Retry
            </button>
          </div>
        } @else {
          <!-- NOT FOUND STATE -->
          <div class="max-w-xl mx-auto my-16 bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-sm">
            <div class="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto mb-5">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
              </svg>
            </div>
            <h1 class="text-2xl font-extrabold text-slate-900">Event Not Found</h1>
            <p class="text-slate-500 text-sm mt-2 leading-relaxed">
              We couldn't find an event matching ID <code class="font-mono bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded text-xs">"{{ eventId }}"</code>. It may have been removed or rescheduled.
            </p>
            <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <a 
                routerLink="/" 
                class="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all shadow-sm">
                Browse All Events
              </a>
              <a 
                routerLink="/events" 
                class="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors">
                Return to Home
              </a>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class EventDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly eventService = inject(EventService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  private readonly reportApi = inject(ReportApiService);

  eventId: string | null = null;
  event: EventItem | undefined = undefined;
  loading = false;
  loadError = '';
  private eventRequestId = 0;
  showReportForm = false;
  reportTarget: 'EVENT' | 'ORGANIZER' = 'EVENT';
  reportReason = '';
  reportDetails = '';
  reportSubmitting = false;
  reportSubmitted = false;
  reportError = '';

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.eventId = params.get('id');
      this.reportTarget = 'EVENT';
      this.reportSubmitted = false;
      this.reportError = '';
      this.loadEvent(this.eventId);
    });
  }

  retryLoadEvent(): void {
    this.loadEvent(this.eventId);
  }

  private loadEvent(id: string | null): void {
    const requestId = ++this.eventRequestId;
    this.event = undefined;
    this.loadError = '';
    const numericId = Number(id);
    if (!id || !Number.isSafeInteger(numericId) || numericId <= 0) {
      this.loading = false;
      this.loadError = 'The event ID is invalid.';
      this.changeDetector.markForCheck();
      return;
    }

    this.loading = true;
    this.changeDetector.markForCheck();
    this.eventService.fetchEventById(numericId).subscribe({
      next: (event) => {
        if (requestId !== this.eventRequestId) return;
        this.event = event;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        if (requestId !== this.eventRequestId) return;
        this.loading = false;
        this.loadError = this.getLoadErrorMessage(error);
        this.changeDetector.markForCheck();
      },
    });
  }

  submitReport(): void {
    if (!this.event || !this.reportReason.trim()) return;
    const targetId = this.reportTarget === 'EVENT'
      ? Number(this.event.id)
      : this.event.organizerId;
    if (!targetId) {
      this.reportError = 'This organizer cannot be reported from this event.';
      return;
    }
    this.reportSubmitting = true;
    this.reportError = '';
    this.reportApi.submit({
      targetType: this.reportTarget,
      targetId,
      reason: this.reportReason.trim(),
      details: this.reportDetails.trim() || undefined,
    }).subscribe({
      next: () => {
        this.reportSubmitting = false;
        this.reportSubmitted = true;
        this.showReportForm = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.reportSubmitting = false;
        this.reportError = error.message;
        this.changeDetector.markForCheck();
      },
    });
  }

  private getLoadErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
        return body.message;
      }
    }
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 0) {
      return 'Cannot connect to the backend. Please try again.';
    }
    return 'The event could not be loaded. It may have been removed or is no longer available.';
  }

  getCategoryBadgeClass(category: string): string {
    switch (category) {
      case 'Technology':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Music':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Business':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Education':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Sports':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
  }
}
