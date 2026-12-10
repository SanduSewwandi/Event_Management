import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
              <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Welcome back</h1>
              <p class="mt-2 text-sm text-slate-500">Sign in to your Evently account</p>
            </div>

            <!-- Success State -->
            @if (submittedSuccessfully()) {
              <div class="p-5 rounded-2xl bg-green-50 border border-green-200 text-center space-y-3">
                <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                  <svg class="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <h2 class="text-base font-bold text-green-900">Signed in successfully</h2>
                <p class="text-xs text-green-700 leading-relaxed">
                  Welcome back, <strong>{{ welcomeName() }}</strong>! Redirecting you now…
                </p>
              </div>
            } @else {
              <!-- Login Form -->
              <form id="login-form" (ngSubmit)="onSubmit()" novalidate class="space-y-5">

                <!-- Session Expired Alert -->
                @if (sessionExpiredMessage()) {
                  <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2" role="alert">
                    <svg class="w-4 h-4 shrink-0 text-amber-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <span class="font-medium leading-relaxed">{{ sessionExpiredMessage() }}</span>
                  </div>
                }

                <!-- Email Field -->
                <div>
                  <label for="login-email" class="block text-sm font-semibold text-slate-700 mb-1.5">
                    Email Address <span class="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="email"
                    id="login-email"
                    name="email"
                    [(ngModel)]="email"
                    (blur)="markTouched('email')"
                    placeholder="you@example.com"
                    autocomplete="email"
                    [disabled]="isLoading()"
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
                  <div class="flex items-center justify-between mb-1.5">
                    <label for="login-password" class="block text-sm font-semibold text-slate-700">
                      Password <span class="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <button
                      type="button"
                      (click)="showForgotPasswordNote.set(true)"
                      class="text-xs font-medium text-indigo-600 hover:text-indigo-800 hover:underline transition-colors cursor-pointer">
                      Forgot password?
                    </button>
                  </div>
                  <div class="relative">
                    <input
                      [type]="showPassword() ? 'text' : 'password'"
                      id="login-password"
                      name="password"
                      [(ngModel)]="password"
                      (blur)="markTouched('password')"
                      placeholder="Enter your password"
                      autocomplete="current-password"
                      [disabled]="isLoading()"
                      class="w-full px-4 py-3 pr-11 rounded-xl border text-sm text-slate-900 placeholder-slate-400 bg-slate-50/60 focus:bg-white focus:outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      [class]="isInvalid('password') ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100'" />
                    <button
                      type="button"
                      (click)="showPassword.set(!showPassword())"
                      [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                      class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
                      @if (showPassword()) {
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
                  @if (isInvalid('password')) {
                    <p class="mt-1.5 text-xs text-rose-600 flex items-center gap-1 font-medium" role="alert">
                      <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                      <span>{{ getError('password') }}</span>
                    </p>
                  }
                </div>

                <!-- Forgot Password Note -->
                @if (showForgotPasswordNote()) {
                  <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                    <svg class="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    <span>
                      Password reset is not yet available. Please contact support if you cannot access your account.
                    </span>
                  </div>
                }

                <!-- Client-side validation error banner -->
                @if (hasAttemptedSubmit() && !isFormValid()) {
                  <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2" role="alert">
                    <svg class="w-4 h-4 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <span>Please correct the highlighted fields before signing in.</span>
                  </div>
                }

                <!-- Server / API error banner -->
                @if (serverError()) {
                  <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2" role="alert">
                    <svg class="w-4 h-4 shrink-0 text-rose-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <span>{{ serverError() }}</span>
                  </div>
                }

                <!-- Submit Button -->
                <button
                  type="submit"
                  id="login-submit-btn"
                  [disabled]="isLoading()"
                  class="w-full py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-sm transition-all shadow-md hover:shadow-indigo-600/25 cursor-pointer flex items-center justify-center gap-2 group mt-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-indigo-600">
                  @if (isLoading()) {
                    <!-- Spinner -->
                    <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                    <span>Signing in…</span>
                  } @else {
                    <span>Sign In</span>
                    <svg class="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                    </svg>
                  }
                </button>
              </form>
            }

            <!-- Footer links -->
            <p class="mt-6 text-center text-sm text-slate-500">
              Don't have an account?
              <a routerLink="/signup" class="font-semibold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors ml-1">Sign Up</a>
            </p>
          </div>

        </div>
      </div>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  password = '';

  readonly showPassword = signal(false);
  readonly showForgotPasswordNote = signal(false);
  readonly hasAttemptedSubmit = signal(false);
  readonly submittedSuccessfully = signal(false);
  readonly isLoading = signal(false);
  readonly serverError = signal('');
  readonly sessionExpiredMessage = signal('');
  readonly welcomeName = signal('');

  touched: Record<string, boolean> = {};
  private returnUrl = '';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const requestedReturnUrl = params.get('returnUrl') ?? '';
      if (requestedReturnUrl.startsWith('/payment/result')
          || requestedReturnUrl.startsWith('/my-registrations')) {
        this.returnUrl = requestedReturnUrl;
      }
      if (params.get('sessionExpired') === 'true') {
        const msg = params.get('message') || 'Your session has expired. Please sign in again.';
        this.sessionExpiredMessage.set(msg);
      }
    });
  }

  markTouched(field: string): void {
    this.touched[field] = true;
    // Clear server and session errors when user starts correcting their input
    if (this.serverError()) this.serverError.set('');
    if (this.sessionExpiredMessage()) this.sessionExpiredMessage.set('');
  }

  isInvalid(field: string): boolean {
    const isTouched = this.touched[field] || this.hasAttemptedSubmit();
    if (!isTouched) return false;
    return !!this.getError(field);
  }

  getError(field: string): string {
    switch (field) {
      case 'email':
        if (!this.email.trim()) return 'Email address is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()))
          return 'Please enter a valid email address.';
        return '';
      case 'password':
        if (!this.password) return 'Password is required.';
        return '';
      default:
        return '';
    }
  }

  isFormValid(): boolean {
    return (
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()) &&
      this.password.length > 0
    );
  }

  onSubmit(): void {
    this.hasAttemptedSubmit.set(true);
    this.serverError.set('');
    this.sessionExpiredMessage.set('');

    if (!this.isFormValid()) return;

    this.isLoading.set(true);

    this.authService
      .login({ email: this.email.trim(), password: this.password })
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.welcomeName.set(response.fullName);
          this.submittedSuccessfully.set(true);
          setTimeout(() => {
            if (this.returnUrl) {
              this.router.navigateByUrl(this.returnUrl);
              return;
            }
            this.router.navigate(this.authService.isAdmin() ? ['/admin/dashboard'] : ['/']);
          }, 1500);
        },
        error: (err: Error) => {
          this.isLoading.set(false);
          this.serverError.set(err.message);
        },
      });
  }

  resetForm(): void {
    this.email = '';
    this.password = '';
    this.showPassword.set(false);
    this.showForgotPasswordNote.set(false);
    this.hasAttemptedSubmit.set(false);
    this.submittedSuccessfully.set(false);
    this.isLoading.set(false);
    this.serverError.set('');
    this.welcomeName.set('');
    this.touched = {};
  }
}
