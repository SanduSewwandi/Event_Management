import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { defer, finalize } from 'rxjs';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-slate-50 flex flex-col">

      <!-- Back to Home link -->
      <div class="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6">
        <a
          routerLink="/"
          class="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors group">
          <svg class="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
          </svg>
          <span>Back to Home</span>
        </a>
      </div>

      <!-- Main content -->
      <div class="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div class="w-full max-w-md">

          <!-- Card -->
          <div class="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-indigo-950/5 p-8 sm:p-10">

            <!-- Header -->
            <div class="text-center mb-8">
              <a routerLink="/" class="inline-flex items-center gap-2.5 mb-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-lg">
                <div class="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                  </svg>
                </div>
                <span class="text-2xl font-extrabold tracking-tight text-slate-900">
                  Event<span class="text-indigo-600">ly</span>
                </span>
              </a>
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Create your account</h1>
              <p class="mt-2 text-sm text-slate-500">Join Evently and discover amazing events</p>
            </div>

            <!-- Success State (shown after backend confirms account creation) -->
            @if (submittedSuccessfully) {
              <div class="p-5 rounded-2xl bg-green-50 border border-green-200 text-center space-y-3">
                <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                  <svg class="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <h2 class="text-base font-bold text-green-900">Account created!</h2>
                <p class="text-xs text-green-700 leading-relaxed">
                  Welcome to Evently, <strong>{{ welcomeName }}</strong>!
                  You are now signed in. Redirecting you…
                </p>
              </div>
            } @else {
              <!-- Sign Up Form -->
              <form id="signup-form" (ngSubmit)="onSubmit()" novalidate class="space-y-5">

                <!-- Full Name Field -->
                <div>
                  <label for="signup-fullname" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Full Name <span class="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="text"
                    id="signup-fullname"
                    name="fullName"
                    [(ngModel)]="fullName"
                    (blur)="markTouched('fullName')"
                    (input)="clearServerError()"
                    placeholder="e.g. Jane Doe"
                    autocomplete="name"
                    [disabled]="isLoading"
                    class="w-full px-4 py-3 rounded-xl border text-sm text-slate-900 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    [class]="isInvalid('fullName') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                  @if (isInvalid('fullName')) {
                    <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium" role="alert">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                      <span>{{ getError('fullName') }}</span>
                    </p>
                  }
                </div>

                <!-- Email Field -->
                <div>
                  <label for="signup-email" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Email Address <span class="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="email"
                    id="signup-email"
                    name="email"
                    [(ngModel)]="email"
                    (blur)="markTouched('email')"
                    (input)="clearServerError()"
                    placeholder="you@example.com"
                    autocomplete="email"
                    [disabled]="isLoading"
                    class="w-full px-4 py-3 rounded-xl border text-sm text-slate-900 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    [class]="isInvalid('email') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                  @if (isInvalid('email')) {
                    <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium" role="alert">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                      <span>{{ getError('email') }}</span>
                    </p>
                  }
                </div>

                <!-- Password Field -->
                <div>
                  <label for="signup-password" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Password <span class="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <div class="relative">
                    <input
                      [type]="showPassword ? 'text' : 'password'"
                      id="signup-password"
                      name="password"
                      [(ngModel)]="password"
                      (blur)="markTouched('password')"
                      (input)="clearServerError()"
                      placeholder="At least 8 characters"
                      autocomplete="new-password"
                      [disabled]="isLoading"
                      class="w-full px-4 py-3 pr-11 rounded-xl border text-sm text-slate-900 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      [class]="isInvalid('password') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                    <button
                      type="button"
                      (click)="showPassword = !showPassword"
                      [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
                      @if (showPassword) {
                        <svg class="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path>
                        </svg>
                      } @else {
                        <svg class="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                        </svg>
                      }
                    </button>
                  </div>

                  <!-- Password strength indicator -->
                  @if (password.length > 0) {
                    <div class="mt-2 flex gap-1" aria-hidden="true">
                      @for (segment of [1,2,3,4]; track segment) {
                        <div
                          class="h-1 flex-1 rounded-full transition-colors"
                          [class]="getStrengthColor(segment)">
                        </div>
                      }
                    </div>
                    <p class="mt-1 text-xs font-medium" [class]="getStrengthTextColor()">
                      Password strength: {{ getStrengthLabel() }}
                    </p>
                  }

                  @if (isInvalid('password')) {
                    <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium" role="alert">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                      <span>{{ getError('password') }}</span>
                    </p>
                  }
                </div>

                <!-- Confirm Password Field -->
                <div>
                  <label for="signup-confirm-password" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Confirm Password <span class="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <div class="relative">
                    <input
                      [type]="showConfirmPassword ? 'text' : 'password'"
                      id="signup-confirm-password"
                      name="confirmPassword"
                      [(ngModel)]="confirmPassword"
                      (blur)="markTouched('confirmPassword')"
                      placeholder="Re-enter your password"
                      autocomplete="new-password"
                      [disabled]="isLoading"
                      class="w-full px-4 py-3 pr-11 rounded-xl border text-sm text-slate-900 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      [class]="isInvalid('confirmPassword') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                    <button
                      type="button"
                      (click)="showConfirmPassword = !showConfirmPassword"
                      [attr.aria-label]="showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
                      @if (showConfirmPassword) {
                        <svg class="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path>
                        </svg>
                      } @else {
                        <svg class="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                        </svg>
                      }
                    </button>
                  </div>
                  @if (isInvalid('confirmPassword')) {
                    <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium" role="alert">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                      <span>{{ getError('confirmPassword') }}</span>
                    </p>
                  }
                </div>

                <!-- Client-side validation error banner -->
                @if (hasAttemptedSubmit && !isFormValid()) {
                  <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2" role="alert">
                    <svg class="w-4 h-4 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <span>Please correct the highlighted fields before creating your account.</span>
                  </div>
                }

                <!-- Server / API error banner -->
                @if (serverError) {
                  <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2" role="alert">
                    <svg class="w-4 h-4 shrink-0 text-rose-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <span>{{ serverError }}</span>
                  </div>
                }

                <!-- Submit Button -->
                <button
                  type="submit"
                  id="signup-submit-btn"
                  [disabled]="isLoading"
                  class="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-sm transition-all shadow-md hover:shadow-indigo-600/25 cursor-pointer flex items-center justify-center gap-2 group mt-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-indigo-600">
                  @if (isLoading) {
                    <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    <span>Creating account…</span>
                  } @else {
                    <span>Create Account</span>
                    <svg class="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                    </svg>
                  }
                </button>
              </form>
            }

            <!-- Footer links -->
            <p class="mt-6 text-center text-sm text-slate-500">
              Already have an account?
              <a routerLink="/login" class="font-semibold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors ml-1">Sign In</a>
            </p>
          </div>

        </div>
      </div>
    </div>
  `,
})
export class SignupComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);

  fullName = '';
  email = '';
  password = '';
  confirmPassword = '';

  showPassword = false;
  showConfirmPassword = false;
  hasAttemptedSubmit = false;
  submittedSuccessfully = false;
  isLoading = false;
  serverError = '';
  welcomeName = '';

  touched: Record<string, boolean> = {};

  markTouched(field: string): void {
    this.touched[field] = true;
  }

  clearServerError(): void {
    if (this.serverError) this.serverError = '';
  }

  isInvalid(field: string): boolean {
    const isTouched = this.touched[field] || this.hasAttemptedSubmit;
    if (!isTouched) return false;
    return !!this.getError(field);
  }

  getError(field: string): string {
    switch (field) {
      case 'fullName':
        if (!this.fullName.trim()) return 'Full name is required.';
        if (this.fullName.trim().length < 2)
          return 'Full name must be at least 2 characters.';
        return '';
      case 'email':
        if (!this.email.trim()) return 'Email address is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()))
          return 'Please enter a valid email address.';
        return '';
      case 'password':
        if (!this.password) return 'Password is required.';
        if (this.password.length < 8)
          return 'Password must be at least 8 characters.';
        return '';
      case 'confirmPassword':
        if (!this.confirmPassword) return 'Please confirm your password.';
        if (this.confirmPassword !== this.password)
          return 'Passwords do not match.';
        return '';
      default:
        return '';
    }
  }

  getPasswordStrength(): number {
    const p = this.password;
    if (p.length === 0) return 0;
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
    return score;
  }

  getStrengthColor(segment: number): string {
    const strength = this.getPasswordStrength();
    if (strength === 0) return 'bg-slate-200';
    if (segment <= strength) {
      if (strength === 1) return 'bg-rose-400';
      if (strength === 2) return 'bg-amber-400';
      if (strength === 3) return 'bg-emerald-400';
      return 'bg-emerald-500';
    }
    return 'bg-slate-200';
  }

  getStrengthLabel(): string {
    const s = this.getPasswordStrength();
    if (s === 0) return 'Too short';
    if (s === 1) return 'Weak';
    if (s === 2) return 'Fair';
    if (s === 3) return 'Good';
    return 'Strong';
  }

  getStrengthTextColor(): string {
    const s = this.getPasswordStrength();
    if (s === 1) return 'text-rose-500';
    if (s === 2) return 'text-amber-500';
    if (s >= 3) return 'text-emerald-600';
    return 'text-slate-400';
  }

  isFormValid(): boolean {
    return (
      this.fullName.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()) &&
      this.password.length >= 8 &&
      this.confirmPassword === this.password
    );
  }

  onSubmit(): void {
    if (this.isLoading) return;

    this.hasAttemptedSubmit = true;
    this.serverError = '';

    if (!this.isFormValid()) return;

    this.isLoading = true;

    // Send only fullName, email, password — confirmPassword is frontend-only
    defer(() =>
      this.authService.register({
        fullName: this.fullName.trim(),
        email: this.email.trim(),
        password: this.password,
      })
    )
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          this.welcomeName = response.fullName;
          this.submittedSuccessfully = true;
          // AuthService already persists the session; redirect after brief delay
          setTimeout(() => this.router.navigate(['/']), 1800);
        },
        error: (error: unknown) => {
          this.serverError = this.getErrorMessage(error);
        },
      });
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
    return 'An unexpected error occurred. Please try again.';
  }

  resetForm(): void {
    this.fullName = '';
    this.email = '';
    this.password = '';
    this.confirmPassword = '';
    this.showPassword = false;
    this.showConfirmPassword = false;
    this.hasAttemptedSubmit = false;
    this.submittedSuccessfully = false;
    this.isLoading = false;
    this.serverError = '';
    this.welcomeName = '';
    this.touched = {};
  }
}
