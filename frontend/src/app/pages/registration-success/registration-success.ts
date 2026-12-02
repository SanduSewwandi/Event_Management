import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Registration, RegistrationRecord } from '../../services/registration';

@Component({
  selector: 'app-registration-success',
  standalone: true,
  imports: [RouterLink],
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
            <span class="text-slate-900 font-medium">Registration Confirmation</span>
          </nav>
        </div>
      </div>

      <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        @if (record) {
          <div class="space-y-6 sm:space-y-8">
            
            <!-- DATABASE CONFIRMATION NOTICE BANNER -->
            <div class="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-start gap-3.5 shadow-2xs">
              <div class="w-6 h-6 rounded-full bg-emerald-200 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <div class="space-y-1">
                <p class="font-bold text-emerald-950">Registration Saved in Database</p>
                <p class="text-emerald-800 leading-relaxed">
                  Your reservation has been confirmed and stored in the PostgreSQL database. Your official pass ID is <span class="font-mono font-bold">{{ record.registrationId }}</span>.
                </p>
              </div>
            </div>

            <!-- SUCCESS HEADER -->
            <div class="text-center space-y-3">
              <div class="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Registration Confirmed!
              </h1>
              <p class="text-slate-600 text-sm sm:text-base max-w-lg mx-auto">
                Thank you, <strong class="text-slate-900">{{ record.attendeeName }}</strong>. Your registration for <strong class="text-indigo-600">{{ record.event.title }}</strong> has been recorded in this session.
              </p>
            </div>

            <!-- TICKET CONFIRMATION PASS CARD -->
            <div class="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-md">
              <!-- Ticket Header / Event Banner -->
              <div class="relative h-44 sm:h-52 bg-slate-900 overflow-hidden">
                <img 
                  [src]="record.event.imageUrl" 
                  [alt]="record.event.title" 
                  class="w-full h-full object-cover opacity-60" />
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
                
                <div class="absolute top-4 left-4 right-4 flex items-center justify-between text-white">
                  <span class="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-md">
                    {{ record.event.category }}
                  </span>
                  <span class="font-mono text-xs text-indigo-300 font-bold bg-slate-950/70 px-2.5 py-1 rounded-lg backdrop-blur-md">
                    {{ record.registrationId }}
                  </span>
                </div>

                <div class="absolute bottom-4 left-4 right-4 text-white">
                  <h2 class="text-xl sm:text-2xl font-extrabold text-white line-clamp-1">
                    {{ record.event.title }}
                  </h2>
                  <p class="text-xs text-slate-300 mt-0.5">
                    Organized by {{ record.event.organizer }}
                  </p>
                </div>
              </div>

              <!-- Ticket Body -->
              <div class="p-6 sm:p-8 space-y-6">
                <!-- Info Grid -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-100 text-xs sm:text-sm">
                  <!-- Date & Time -->
                  <div class="flex items-start gap-3">
                    <div class="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                      </svg>
                    </div>
                    <div>
                      <span class="text-slate-400 block text-xs">Date & Time</span>
                      <strong class="text-slate-900 block mt-0.5">{{ record.event.date }}</strong>
                      <span class="text-slate-500 block text-xs">{{ record.event.time }}</span>
                    </div>
                  </div>

                  <!-- Venue & Location -->
                  <div class="flex items-start gap-3">
                    <div class="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                    </div>
                    <div>
                      <span class="text-slate-400 block text-xs">Location</span>
                      <strong class="text-slate-900 block mt-0.5">{{ record.event.venueName }}</strong>
                      <span class="text-slate-500 block text-xs">{{ record.event.location }}</span>
                    </div>
                  </div>
                </div>

                <!-- Registration Details -->
                <div class="space-y-3 pb-6 border-b border-slate-100 text-xs sm:text-sm">
                  <div class="flex justify-between py-1 text-slate-600">
                    <span>Attendee Name:</span>
                    <strong class="text-slate-900 font-semibold">{{ record.attendeeName }}</strong>
                  </div>
                  <div class="flex justify-between py-1 text-slate-600">
                    <span>Email Address:</span>
                    <strong class="text-slate-900 font-semibold">{{ record.attendeeEmail }}</strong>
                  </div>
                  @if (record.attendeePhone) {
                    <div class="flex justify-between py-1 text-slate-600">
                      <span>Phone:</span>
                      <strong class="text-slate-900 font-semibold">{{ record.attendeePhone }}</strong>
                    </div>
                  }
                  <div class="flex justify-between py-1 text-slate-600">
                    <span>Tickets Issued:</span>
                    <strong class="text-slate-900 font-semibold">{{ record.ticketsCount }}x General Admission</strong>
                  </div>
                  <div class="flex justify-between py-1 text-slate-600">
                    <span>Total Amount:</span>
                    <strong class="text-indigo-600 font-bold">{{ record.totalPrice }}</strong>
                  </div>
                  <div class="flex justify-between py-1 text-slate-600">
                    <span>Issued Date:</span>
                    <span class="text-slate-500">{{ record.registrationDate }}</span>
                  </div>
                </div>

                <!-- Mock QR Pass Visual -->
                <div class="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200">
                  <div class="flex items-center gap-3">
                    <div class="w-12 h-12 bg-white rounded-xl border border-slate-200 flex items-center justify-center p-1.5 shadow-2xs">
                      <!-- Stylized QR grid representation -->
                      <svg class="w-full h-full text-slate-900" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm13-2h3v2h-3v-2zm-3 0h2v3h-2v-3zm3 3h3v5h-3v-5zm-5 2h2v3h-2v-3zm2 2h3v2h-3v-2z"></path>
                      </svg>
                    </div>
                    <div>
                      <p class="text-xs font-bold text-slate-900">Digital Entry Barcode</p>
                      <p class="text-[11px] text-slate-500">Scan code at registration desk upon arrival</p>
                    </div>
                  </div>

                  <span class="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    Confirmed Registration Pass
                  </span>
                </div>
              </div>

              <!-- Ticket Card Footer Actions -->
              <div class="bg-slate-50 p-6 sm:p-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button 
                  type="button" 
                  (click)="printPass()"
                  class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-2xs">
                  <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path>
                  </svg>
                  <span>Print Ticket Pass</span>
                </button>

                <div class="flex items-center gap-3 w-full sm:w-auto">
                  <a 
                    [routerLink]="['/events', record.event.id]" 
                    class="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl bg-slate-200/80 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition-colors">
                    Event Details
                  </a>
                  <a 
                    routerLink="/" 
                    class="w-full sm:w-auto text-center px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm">
                    Explore Events
                  </a>
                </div>
              </div>
            </div>

          </div>
        } @else {
          <!-- Empty State: No registration found -->
          <div class="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-sm">
            <div class="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-5">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
              </svg>
            </div>
            <h1 class="text-2xl font-extrabold text-slate-900">No Active Registration Found</h1>
            <p class="text-slate-500 text-sm mt-2 leading-relaxed">
              You haven't submitted an event registration in this session, or the session was refreshed.
            </p>
            <div class="mt-6">
              <a 
                routerLink="/" 
                class="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all shadow-sm">
                <span>Browse Upcoming Events</span>
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                </svg>
              </a>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class RegistrationSuccessComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly registrationService = inject(Registration);

  record: RegistrationRecord | null = null;

  ngOnInit(): void {
    // Attempt to read from registration service first, fallback to history.state
    const fromService = this.registrationService.getLatestRegistration();
    if (fromService) {
      this.record = fromService;
    } else {
      const state = history.state as { record?: RegistrationRecord };
      if (state && state.record) {
        this.record = state.record;
      }
    }
  }

  printPass(): void {
    window.print();
  }
}
