import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EventService } from '../../services/event.service';
import { RegistrationApiService } from '../../services/registration-api.service';
import { EventItem } from '../../models/event.model';
import { Registration, RegistrationRecord } from '../../services/registration';
import { PlatformInfoService } from '../../services/platform-info.service';
import { AuthService } from '../../services/auth.service';
import { defer, finalize } from 'rxjs';
import { PaymentApiService } from '../../services/payment-api.service';
import { PaymentInitiationResponse } from '../../models/payment.model';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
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
            @if (event) {
              <a [routerLink]="['/events', event.id]" class="hover:text-indigo-600 transition-colors truncate max-w-[160px] sm:max-w-xs">
                {{ event.title }}
              </a>
              <span aria-hidden="true" class="text-slate-300">/</span>
            }
            <span class="text-slate-900 font-medium">Register</span>
          </nav>
        </div>
      </div>

      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <!-- Return to Event Details link -->
        @if (event) {
          <a 
            [routerLink]="['/events', event.id]" 
            class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-6 transition-colors group">
            <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
            </svg>
            <span>Back to event details</span>
          </a>
        } @else {
          <a 
            routerLink="/" 
            class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-6 transition-colors group">
            <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
            </svg>
            <span>Back to home</span>
          </a>
        }

        @if (loading) {
          <div class="space-y-6 animate-pulse max-w-7xl mx-auto py-6">
            <div class="h-8 bg-slate-200 rounded-xl w-1/3 mb-4"></div>
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div class="lg:col-span-7 xl:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-8 h-96"></div>
              <div class="lg:col-span-5 xl:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-8 h-80"></div>
            </div>
          </div>
        } @else if (event) {
          <div class="space-y-6">
            <!-- Header title -->
            <div>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold mb-3">
                <span class="w-2 h-2 rounded-full bg-indigo-600" aria-hidden="true"></span>
                <span>Secure Event Registration</span>
              </div>
              <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Register for Event
              </h1>
              <p class="text-slate-600 text-sm sm:text-base mt-1">
                Complete your details below to reserve your entry pass for <strong class="text-slate-800">{{ event.title }}</strong>.
              </p>
              @if (isLegacyNonLkrPaidEvent) {
                <p role="alert" class="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  This event has a legacy {{ event.ticketCurrency }} price and cannot be paid as LKR. Please ask the organizer to update the event price to LKR.
                </p>
              }
              @if (isPaidLkrEvent) {
                <p class="mt-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
                  Online payment in LKR is required. You will be redirected to PayHere hosted checkout; Evently never collects card details.
                </p>
              }
            </div>

            <!-- Main Layout: Form (Left) & Event Summary (Right) -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              <!-- FORM COLUMN (8 cols) -->
              <div class="lg:col-span-7 xl:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
                <form (ngSubmit)="onSubmit()" novalidate class="space-y-6">
                  
                  <!-- Section 1: Attendee Info -->
                  <div>
                    <h2 class="text-lg font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                      <span>1. Attendee Information</span>
                      <span class="text-xs font-normal text-slate-400">* Required fields</span>
                    </h2>

                    <div class="space-y-4">
                      <!-- Full Name Field -->
                      <div>
                        <label for="fullName" class="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                          Full Name <span class="text-rose-500">*</span>
                        </label>
                        <input 
                          type="text" 
                          id="fullName" 
                          name="fullName"
                          [(ngModel)]="fullName"
                          (blur)="onFieldBlur('fullName')"
                          placeholder="e.g. Jane Doe"
                          class="w-full px-4 py-3 rounded-xl border text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:outline-none transition-all"
                          [class]="isFieldInvalid('fullName') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'"
                          required />
                        @if (isFieldInvalid('fullName')) {
                          <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium">
                            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            <span>Please enter your full name (at least 2 characters).</span>
                          </p>
                        }
                      </div>

                      <!-- Email Address Field -->
                      <div>
                        <label for="email" class="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                          Email Address <span class="text-rose-500">*</span>
                        </label>
                        <input 
                          type="email" 
                          id="email" 
                          name="email"
                          [(ngModel)]="email"
                          (blur)="onFieldBlur('email')"
                          placeholder="e.g. jane.doe@example.com"
                          class="w-full px-4 py-3 rounded-xl border text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:outline-none transition-all"
                          [class]="isFieldInvalid('email') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'"
                          required />
                        @if (isFieldInvalid('email')) {
                          <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium">
                            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            <span>Please enter a valid email address.</span>
                          </p>
                        }
                      </div>

                      <!-- PayHere requires a contact phone for paid checkout. -->
                      <div>
                        <div class="flex items-center justify-between mb-1.5">
                          <label for="phone" class="block text-xs sm:text-sm font-semibold text-slate-700">
                        Phone Number @if (isPaidLkrEvent) { <span class="text-rose-500">*</span> }
                          </label>
                      @if (!isPaidLkrEvent) { <span class="text-xs text-slate-400">Optional</span> }
                        </div>
                        <input 
                          type="tel" 
                          id="phone" 
                          name="phone"
                          [(ngModel)]="phone"
                          (blur)="onFieldBlur('phone')"
                          placeholder="e.g. +94 77 123 4567"
                          [required]="isPaidLkrEvent"
                          class="w-full px-4 py-3 rounded-xl border text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:outline-none transition-all"
                          [class]="isFieldInvalid('phone') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                        @if (isFieldInvalid('phone')) {
                          <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium">
                            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            <span>Please enter a valid phone number (digits, +, hyphens).</span>
                          </p>
                        }
                      </div>
                      @if (isPaidLkrEvent) {
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div class="sm:col-span-2">
                            <label for="billingAddress" class="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                              Billing Address <span class="text-rose-500">*</span>
                            </label>
                            <input id="billingAddress" name="billingAddress" [(ngModel)]="billingAddress"
                              maxlength="100" autocomplete="street-address" required
                              class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100" />
                          </div>
                          <div>
                            <label for="billingCity" class="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                              City <span class="text-rose-500">*</span>
                            </label>
                            <input id="billingCity" name="billingCity" [(ngModel)]="billingCity"
                              maxlength="50" autocomplete="address-level2" required
                              class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100" />
                          </div>
                          <div>
                            <label for="billingCountry" class="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                              Country <span class="text-rose-500">*</span>
                            </label>
                            <input id="billingCountry" name="billingCountry" [(ngModel)]="billingCountry"
                              maxlength="50" autocomplete="country-name" required
                              class="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-slate-50/60 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100" />
                          </div>
                        </div>
                      }
                    </div>
                  </div>

                  <!-- Section 2: Ticket Quantity Selection -->
                  <div class="pt-4">
                    <h2 class="text-lg font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100">
                      2. Ticket Selection
                    </h2>

                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                      <div>
                        <p class="font-bold text-slate-900 text-sm">General Admission Pass</p>
                        <p class="text-xs text-slate-500 mt-0.5">Full access to live sessions, Q&amp;A, and networking zones</p>
                      </div>

                      <div class="flex items-center gap-3">
                        <button 
                          type="button" 
                          (click)="changeTicketCount(-1)"
                          [disabled]="ticketCount <= 1"
                          aria-label="Decrease ticket count"
                          class="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center font-bold text-base transition-colors">
                          -
                        </button>
                        <span class="w-6 text-center font-bold text-slate-900 text-base" aria-live="polite">
                          {{ ticketCount }}
                        </span>
                        <button 
                          type="button" 
                          (click)="changeTicketCount(1)"
                          [disabled]="ticketCount >= maxTickets || (event.availableSeats !== undefined && ticketCount >= event.availableSeats)"
                          aria-label="Increase ticket count"
                          class="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center font-bold text-base transition-colors">
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- Section 3: Terms & Agreement -->
                  <div class="pt-2">
                    <label class="flex items-start gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox" 
                        name="agreeTerms"
                        [(ngModel)]="agreeTerms"
                        (blur)="onFieldBlur('agreeTerms')"
                        class="mt-1 w-4 h-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500 cursor-pointer" />
                      <span class="text-xs text-slate-600 leading-relaxed">
                        I agree to receive event access updates and adhere to the attendee code of conduct. I understand my registration will be stored in the event system.
                      </span>
                    </label>
                    @if (isFieldInvalid('agreeTerms')) {
                      <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium pl-7">
                        <span>You must accept the terms before proceeding.</span>
                      </p>
                    }
                  </div>

                  <!-- API Error Banner -->
                  @if (apiError) {
                    <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                      <svg class="w-4 h-4 shrink-0 text-rose-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                      </svg>
                      <span>{{ apiError }}</span>
                    </div>
                  }
                  @if (platformInfoError) {
                    <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                      <p>{{ platformInfoError }}</p>
                      <button type="button" class="mt-2 font-semibold underline" (click)="loadPlatformInfo()">
                        Retry ticket settings
                      </button>
                    </div>
                  }

                  <!-- Form Global Error Banner (if submission failed) -->
                  @if (hasAttemptedSubmit && !isFormValid()) {
                    <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                      <svg class="w-4 h-4 shrink-0 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                      </svg>
                      <span>Please correct the highlighted fields before submitting your registration.</span>
                    </div>
                  }

                  <!-- Submit Action Button -->
                  <div class="pt-2">
                    <button 
                      type="submit" 
                      [disabled]="submitting || platformInfoLoading || !!platformInfoError || event.availableSeats === 0 || isLegacyNonLkrPaidEvent"
                      class="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-base transition-all shadow-md hover:shadow-indigo-600/25 cursor-pointer flex items-center justify-center gap-2 group">
                      @if (submitting) {
                        <svg class="animate-spin w-5 h-5 text-white" fill="none" viewBox="0 0 24 24">
                          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                        </svg>
                        <span>{{ isPaidLkrEvent ? 'Preparing secure checkout…' : 'Registering…' }}</span>
                      } @else {
                        <span>{{ isPaidLkrEvent ? 'Continue to PayHere' : 'Submit Registration' }}</span>
                        <svg class="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                        </svg>
                      }
                    </button>
                    <p class="text-center text-xs text-slate-400 mt-2.5">
                      @if (isPaidLkrEvent) {
                        Registration and tickets are confirmed only after PayHere verifies your payment.
                      } @else {
                        Your registration is saved to the database &bull; Confirmation details shown on next page
                      }
                    </p>
                  </div>
                </form>
              </div>

              <!-- SUMMARY SIDEBAR (4 cols) -->
              <aside class="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-28 space-y-6">
                <div class="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-5">
                  <h2 class="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
                    Order Summary
                  </h2>

                  <!-- Event mini banner & title -->
                  <div class="flex gap-3.5">
                    <img 
                      [src]="event.imageUrl" 
                      [alt]="event.title" 
                      class="w-20 h-20 rounded-2xl object-cover shrink-0 border border-slate-100" />
                    <div class="min-w-0">
                      <span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 mb-1 border border-indigo-200">
                        {{ event.category }}
                      </span>
                      <h3 class="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                        {{ event.title }}
                      </h3>
                      <p class="text-xs text-slate-500 mt-1 truncate">
                        By {{ event.organizer }}
                      </p>
                    </div>
                  </div>

                  <!-- Date & Location summary -->
                  <div class="space-y-2 py-3 border-y border-slate-100 text-xs text-slate-600">
                    <div class="flex items-start gap-2">
                      <svg class="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                      </svg>
                      <span>{{ event.date }} &bull; {{ event.time }}</span>
                    </div>
                    <div class="flex items-start gap-2">
                      <svg class="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                      <span class="truncate">{{ event.venueName }}, {{ event.location }}</span>
                    </div>
                  </div>

                  <!-- Price breakdown calculation -->
                  <div class="space-y-2 text-xs">
                    <div class="flex justify-between text-slate-600">
                      <span>Ticket Price (x{{ ticketCount }})</span>
                      <span class="font-medium text-slate-900">{{ event.price }}</span>
                    </div>
                    <div class="flex justify-between text-slate-600">
                      <span>Platform Fee</span>
                      <span class="font-medium text-emerald-600">Free</span>
                    </div>
                    <div class="flex justify-between text-base font-extrabold text-slate-900 pt-3 border-t border-slate-100">
                      <span>Total Amount</span>
                      <span class="text-indigo-600">{{ calculateTotal() }}</span>
                    </div>
                  </div>

                  <!-- Security note -->
                  <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-500 flex items-start gap-2 leading-relaxed">
                    <svg class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                    </svg>
                    <span>Registration is persisted to the PostgreSQL database via the Spring Boot API.</span>
                  </div>
                </div>
              </aside>

            </div>
          </div>
        } @else if (eventLoadError) {
          <div class="max-w-xl mx-auto my-16 bg-rose-50 rounded-3xl border border-rose-200 p-8 text-center">
            <h1 class="text-xl font-bold text-rose-900">Unable to load this event</h1>
            <p role="alert" class="text-sm text-rose-700 mt-2">{{ eventLoadError }}</p>
            <button type="button" (click)="retryLoadEvent()" class="mt-5 px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold text-sm">
              Retry
            </button>
          </div>
        } @else {
          <!-- Event Not Found State -->
          <div class="max-w-xl mx-auto my-16 bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-sm">
            <div class="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto mb-5">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
              </svg>
            </div>
            <h1 class="text-2xl font-extrabold text-slate-900">Event Not Found</h1>
            <p class="text-slate-500 text-sm mt-2 leading-relaxed">
              We couldn't find an event to register for. The event ID may be invalid or no longer available.
            </p>
            <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <a 
                routerLink="/" 
                class="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all shadow-sm">
                Browse Events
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
export class RegisterComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventService = inject(EventService);
  private readonly registrationService = inject(Registration);
  private readonly registrationApi = inject(RegistrationApiService);
  private readonly platformInfo = inject(PlatformInfoService);
  private readonly authService = inject(AuthService);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  eventId: string | null = null;
  event: EventItem | undefined = undefined;
  loading = false;
  eventLoadError = '';
  platformInfoLoading = true;
  platformInfoError = '';
  private eventRequestId = 0;

  fullName = '';
  email = '';
  phone = '';
  billingAddress = '';
  billingCity = '';
  billingCountry = 'Sri Lanka';
  ticketCount = 1;
  maxTickets = 5;
  agreeTerms = false;

  hasAttemptedSubmit = false;
  submitting = false;
  apiError: string | null = null;
  touchedFields: Record<string, boolean> = {};

  get isPaidLkrEvent(): boolean {
    return !!this.event
      && (this.event.ticketPrice ?? 0) > 0
      && this.event.ticketCurrency === 'LKR';
  }

  get isLegacyNonLkrPaidEvent(): boolean {
    return !!this.event
      && (this.event.ticketPrice ?? 0) > 0
      && this.event.ticketCurrency !== 'LKR';
  }

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.fullName = user.fullName;
      this.email = user.email;
    }
    this.loadPlatformInfo();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.eventId = params.get('id');
      this.loadEvent(this.eventId);
    });
  }

  loadPlatformInfo(): void {
    this.platformInfoLoading = true;
    this.platformInfoError = '';
    this.changeDetector.markForCheck();
    this.platformInfo.getInfo().subscribe({
      next: (info) => {
        this.maxTickets = Math.max(1, Math.min(5, info.maxTicketsPerRegistration));
        this.ticketCount = Math.min(this.ticketCount, this.maxTickets);
        this.platformInfoLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: Error) => {
        this.platformInfoLoading = false;
        this.platformInfoError = error.message || 'Unable to load ticket settings.';
        this.changeDetector.markForCheck();
      },
    });
  }

  retryLoadEvent(): void {
    this.loadEvent(this.eventId);
  }

  private loadEvent(id: string | null): void {
    const requestId = ++this.eventRequestId;
    this.event = undefined;
    this.eventLoadError = '';
    const numericId = Number(id);
    if (!id || !Number.isSafeInteger(numericId) || numericId <= 0) {
      this.loading = false;
      this.eventLoadError = 'The event ID is invalid.';
      this.changeDetector.markForCheck();
      return;
    }

    this.loading = true;
    this.changeDetector.markForCheck();
    this.eventService.fetchEventById(numericId).subscribe({
      next: (event) => {
        if (requestId !== this.eventRequestId) return;
        this.event = event;
        const seatLimit = event.availableSeats == null || event.availableSeats === 0
          ? this.maxTickets
          : event.availableSeats;
        this.ticketCount = Math.min(this.ticketCount, seatLimit);
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        if (requestId !== this.eventRequestId) return;
        this.loading = false;
        this.eventLoadError = this.getLoadErrorMessage(error);
        this.changeDetector.markForCheck();
      },
    });
  }

  changeTicketCount(delta: number): void {
    const next = this.ticketCount + delta;
    const availableLimit = this.event?.availableSeats ?? this.maxTickets;
    if (next >= 1 && next <= this.maxTickets && next <= availableLimit) {
      this.ticketCount = next;
    }
  }

  calculateTotal(): string {
    if (!this.event) return '0.00';
    if (this.event.ticketPrice == null) return 'Price not set';
    if (this.event.ticketPrice === 0) return 'Free';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: this.event.ticketCurrency ?? 'USD',
    }).format(this.event.ticketPrice * this.ticketCount);
  }

  onFieldBlur(fieldName: string): void {
    this.touchedFields[fieldName] = true;
  }

  isFieldInvalid(fieldName: string): boolean {
    const isTouched = this.touchedFields[fieldName] || this.hasAttemptedSubmit;
    if (!isTouched) return false;

    switch (fieldName) {
      case 'fullName':
        return this.fullName.trim().length < 2;
      case 'email':
        return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
      case 'phone':
        if (!this.phone.trim()) return this.isPaidLkrEvent;
        return !/^[+0-9\s\-()]{7,20}$/.test(this.phone.trim());
      case 'agreeTerms':
        return !this.agreeTerms;
      default:
        return false;
    }
  }

  isFormValid(): boolean {
    return (
      this.fullName.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()) &&
      (this.isPaidLkrEvent
        ? /^[+0-9\s\-()]{7,20}$/.test(this.phone.trim())
          && !!this.billingAddress.trim()
          && !!this.billingCity.trim()
          && !!this.billingCountry.trim()
        : (!this.phone.trim() || /^[+0-9\s\-()]{7,20}$/.test(this.phone.trim()))) &&
      this.agreeTerms
    );
  }

  onSubmit(): void {
    if (this.submitting) {
      return;
    }

    this.hasAttemptedSubmit = true;
    this.apiError = null;

    if (this.event?.availableSeats === 0) {
      this.apiError = 'This event is fully booked.';
      return;
    }
    if (this.isLegacyNonLkrPaidEvent) {
      this.apiError = 'This paid event must be updated to LKR by its organizer before checkout.';
      return;
    }
    if (this.platformInfoLoading || this.platformInfoError) {
      this.apiError = 'Ticket settings must be available before registration.';
      return;
    }
    if (!this.event || !this.isFormValid()) {
      return;
    }

    const numericEventId = Number(this.event.id);
    if (isNaN(numericEventId)) {
      this.apiError = 'Invalid event ID.';
      return;
    }

    this.submitting = true;

    if (this.isPaidLkrEvent) {
      this.paymentApi.initiate(numericEventId, {
        attendeeName: this.fullName.trim(),
        attendeeEmail: this.email.trim(),
        phone: this.phone.trim(),
        address: this.billingAddress.trim(),
        city: this.billingCity.trim(),
        country: this.billingCountry.trim(),
        ticketCount: this.ticketCount,
      }).pipe(finalize(() => {
        this.submitting = false;
        this.changeDetector.markForCheck();
      })).subscribe({
        next: (response) => this.submitPayHereCheckout(response),
        error: (error: unknown) => {
          this.apiError = this.getErrorMessage(error);
          this.changeDetector.markForCheck();
        },
      });
      return;
    }

    defer(() =>
      this.registrationApi.register(numericEventId, {
        attendeeName: this.fullName.trim(),
        attendeeEmail: this.email.trim(),
        ticketCount: this.ticketCount,
      })
    )
      .pipe(
        finalize(() => {
          this.submitting = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          // Build a RegistrationRecord compatible with the success page
          const record: RegistrationRecord = {
            registrationId: `EVT-REG-${response.id}`,
            event: this.event!,
            attendeeName: response.attendeeName,
            attendeeEmail: response.attendeeEmail,
            attendeePhone: this.phone.trim() || undefined,
            ticketsCount: response.ticketCount ?? this.ticketCount,
            totalPrice: this.calculateTotal(),
            registrationDate: new Date(response.registeredAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          };

          this.registrationService.setLatestRegistration(record);

          this.router.navigate(['/registration-success'], {
            state: { record },
          });
        },
        error: (error: unknown) => {
          this.apiError = this.getErrorMessage(error);
        },
      });
  }

  private submitPayHereCheckout(response: PaymentInitiationResponse): void {
    let checkoutUrl: URL;
    try {
      checkoutUrl = new URL(response.checkoutUrl);
    } catch {
      this.apiError = 'The payment provider returned an invalid checkout URL.';
      return;
    }
    if (checkoutUrl.protocol !== 'https:'
        || !['sandbox.payhere.lk', 'www.payhere.lk'].includes(checkoutUrl.hostname)) {
      this.apiError = 'The payment provider returned an unsupported checkout URL.';
      return;
    }

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = checkoutUrl.toString();
    for (const [name, value] of Object.entries(response.checkoutFields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (typeof error === 'string' && error) {
      return error;
    }
    if (typeof error === 'object' && error !== null) {
      if ('error' in error && typeof error.error === 'string' && error.error) {
        return error.error;
      }
      if ('error' in error && typeof error.error === 'object' && error.error !== null) {
        if ('message' in error.error && typeof error.error.message === 'string') {
          return error.error.message;
        }
        if ('detail' in error.error && typeof error.error.detail === 'string') {
          return error.error.detail;
        }
      }
      if ('message' in error && typeof error.message === 'string' && error.message) {
        return error.message;
      }
      if ('detail' in error && typeof error.detail === 'string' && error.detail) {
        return error.detail;
      }
    }
    return 'Registration failed unexpectedly. Please try again.';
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
}
