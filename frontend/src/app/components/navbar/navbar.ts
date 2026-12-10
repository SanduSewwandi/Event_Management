import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-20">

          <!-- Logo -->
          <a routerLink="/" class="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-lg shrink-0">
            <div class="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm group-hover:bg-indigo-700 transition-colors">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
            </div>
            <span class="text-2xl font-extrabold tracking-tight text-slate-900">
              Event<span class="text-indigo-600">ly</span>
            </span>
          </a>

          <!-- Desktop Navigation Links (Role-Aware) -->
          <nav class="hidden lg:flex items-center gap-6">
            <!-- Common links for all users -->
            <a 
              routerLink="/" 
              routerLinkActive="text-indigo-600 font-semibold" 
              [routerLinkActiveOptions]="{ exact: true }"
              class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
              Home
            </a>
            <a 
              routerLink="/" 
              fragment="explore-events" 
              class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
              Explore Events
            </a>

            <!-- Logged In Links -->
            @if (authService.isLoggedIn()) {
              <a 
                routerLink="/my-registrations" 
                routerLinkActive="text-indigo-600 font-semibold" 
                class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
                My Registrations
              </a>
              <a
                routerLink="/my-tickets"
                routerLinkActive="text-indigo-600 font-semibold"
                class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
                My Tickets
              </a>

              <!-- Organizer & Admin Specific Navigation -->
              @if (authService.isOrganizer()) {
                <a 
                  routerLink="/organizer/dashboard" 
                  routerLinkActive="text-indigo-600 font-semibold" 
                  class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
                  Organizer Dashboard
                </a>
                <a 
                  routerLink="/organizer/events" 
                  routerLinkActive="text-indigo-600 font-semibold" 
                  class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
                  My Events
                </a>
                <a 
                  routerLink="/organizer/events/create" 
                  routerLinkActive="text-indigo-600 font-semibold" 
                  class="text-sm font-medium text-indigo-600 font-semibold hover:text-indigo-700 flex items-center gap-1 transition-colors">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
                  </svg>
                  <span>Create Event</span>
                </a>
              }

              <!-- Admin Specific Link -->
              @if (authService.isAdmin()) {
                <a 
                  routerLink="/admin/dashboard"
                  routerLinkActive="text-indigo-600 font-semibold" 
                  class="text-sm font-medium text-amber-600 hover:text-amber-700 font-semibold transition-colors flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                  <span>Admin</span>
                </a>
              }
            } @else {
              <a 
                routerLink="/" 
                fragment="about" 
                class="text-sm font-medium text-slate-700 hover:text-indigo-600 transition-colors">
                About
              </a>
            }
          </nav>

          <!-- Desktop User / Auth Actions -->
          <div class="hidden lg:flex items-center gap-3">
            @if (authService.isLoggedIn()) {
              <!-- Regular user prompt to become organizer -->
              @if (authService.isRegularUser()) {
                <a
                  routerLink="/request-organizer"
                  class="text-xs font-semibold text-indigo-600 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-200/80 px-3 py-1.5 rounded-full transition-colors">
                  Become an Organizer
                </a>
              }

              <!-- User Profile & Role Tag -->
              <div class="flex items-center gap-2 pl-2">
                <div class="flex flex-col items-end">
                  <span class="text-xs font-bold text-slate-800 leading-tight">
                    {{ authService.currentUser()?.fullName }}
                  </span>
                  <span
                    class="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded"
                    [class]="getRoleBadgeClass(authService.userRole())">
                    {{ authService.userRole() }}
                  </span>
                </div>
                <div class="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 uppercase">
                  {{ getUserInitials() }}
                </div>
              </div>

              <!-- Logout Button -->
              <button 
                type="button" 
                (click)="onLogout()"
                title="Sign out of your account"
                class="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                </svg>
              </button>
            } @else {
              <a 
                routerLink="/login"
                class="text-sm font-medium text-slate-700 hover:text-indigo-600 px-4 py-2.5 rounded-lg transition-colors cursor-pointer">
                Login
              </a>
              <a 
                routerLink="/signup"
                class="text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 px-5 py-2.5 rounded-xl transition-all shadow-sm hover:shadow cursor-pointer">
                Sign Up
              </a>
            }
          </div>

          <!-- Mobile Hamburger Button -->
          <div class="flex lg:hidden">
            <button 
              type="button" 
              (click)="toggleMobileMenu()"
              class="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              [attr.aria-expanded]="isMobileMenuOpen"
              aria-label="Toggle Navigation Menu">
              @if (!isMobileMenuOpen) {
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path>
                </svg>
              } @else {
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              }
            </button>
          </div>
        </div>
      </div>

      <!-- Mobile Dropdown Menu -->
      @if (isMobileMenuOpen) {
        <div class="lg:hidden border-t border-slate-100 bg-white px-4 pt-3 pb-6 space-y-3 shadow-lg">
          @if (authService.isLoggedIn()) {
            <div class="px-3 py-2 bg-slate-50 rounded-xl flex items-center justify-between">
              <div>
                <p class="text-xs font-bold text-slate-800">{{ authService.currentUser()?.fullName }}</p>
                <p class="text-[11px] text-slate-500">{{ authService.currentUser()?.email }}</p>
              </div>
              <span
                class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded"
                [class]="getRoleBadgeClass(authService.userRole())">
                {{ authService.userRole() }}
              </span>
            </div>
          }

          <nav aria-label="Mobile Navigation" class="flex flex-col space-y-1">
            <a 
              routerLink="/" 
              (click)="closeMobileMenu()"
              class="px-3 py-2 rounded-lg text-sm font-semibold text-slate-800 hover:text-indigo-600 hover:bg-slate-50">
              Home
            </a>
            <a 
              routerLink="/" 
              fragment="explore-events" 
              (click)="closeMobileMenu()"
              class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-indigo-600 hover:bg-slate-50">
              Explore Events
            </a>

            @if (authService.isLoggedIn()) {
              <a 
                routerLink="/my-registrations" 
                (click)="closeMobileMenu()"
                class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-indigo-600 hover:bg-slate-50">
                My Registrations
              </a>
              <a
                routerLink="/my-tickets"
                (click)="closeMobileMenu()"
                class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-indigo-600 hover:bg-slate-50">
                My Tickets
              </a>

              @if (authService.isRegularUser()) {
                <a 
                  routerLink="/request-organizer" 
                  (click)="closeMobileMenu()"
                  class="px-3 py-2 rounded-lg text-sm font-semibold text-indigo-600 bg-indigo-50/80">
                  Become an Organizer
                </a>
              }

              @if (authService.isOrganizer()) {
                <a 
                  routerLink="/organizer/dashboard" 
                  (click)="closeMobileMenu()"
                  class="px-3 py-2 rounded-lg text-sm font-semibold text-indigo-600 hover:bg-indigo-50">
                  Organizer Dashboard
                </a>
                <a 
                  routerLink="/organizer/events" 
                  (click)="closeMobileMenu()"
                  class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-indigo-600 hover:bg-slate-50">
                  My Events
                </a>
                <a 
                  routerLink="/organizer/events/create" 
                  (click)="closeMobileMenu()"
                  class="px-3 py-2 rounded-lg text-sm font-medium text-indigo-600 hover:bg-indigo-50">
                  + Create Event
                </a>
              }

              @if (authService.isAdmin()) {
                <a 
                  routerLink="/admin/dashboard"
                  (click)="closeMobileMenu()"
                  class="px-3 py-2 rounded-lg text-sm font-semibold text-amber-600 hover:bg-amber-50">
                  Administration
                </a>
              }

              <div class="pt-3 border-t border-slate-100">
                <button 
                  type="button" 
                  (click)="onLogout(); closeMobileMenu()"
                  class="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 flex items-center justify-between">
                  <span>Sign Out</span>
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                  </svg>
                </button>
              </div>
            } @else {
              <div class="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                <a 
                  routerLink="/login"
                  (click)="closeMobileMenu()"
                  class="w-full text-center py-2.5 px-4 text-sm font-medium text-slate-700 hover:text-indigo-600 border border-slate-200 rounded-xl">
                  Login
                </a>
                <a 
                  routerLink="/signup"
                  (click)="closeMobileMenu()"
                  class="w-full text-center py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm">
                  Sign Up
                </a>
              </div>
            }
          </nav>
        </div>
      }
    </header>
  `,
})
export class NavbarComponent {
  readonly authService = inject(AuthService);
  isMobileMenuOpen = false;

  toggleMobileMenu(): void {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen = false;
  }

  onLogout(): void {
    this.authService.logout();
  }

  getUserInitials(): string {
    const name = this.authService.currentUser()?.fullName ?? 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  getRoleBadgeClass(role: string | null | undefined): string {
    switch (role?.toUpperCase()) {
      case 'ADMIN':
        return 'bg-purple-100 text-purple-800';
      case 'ORGANIZER':
        return 'bg-indigo-100 text-indigo-800';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  }
}
