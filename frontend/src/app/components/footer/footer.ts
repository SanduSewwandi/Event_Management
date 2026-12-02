import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer id="about" class="bg-slate-900 text-slate-400 pt-16 pb-12 border-t border-slate-800">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 mb-12">
          <!-- Brand column -->
          <div class="lg:col-span-2 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                </svg>
              </div>
              <span class="text-2xl font-bold tracking-tight text-white">
                Event<span class="text-indigo-400">ly</span>
              </span>
            </div>
            <p class="text-slate-400 text-sm leading-relaxed max-w-sm">
              The premier platform to discover, attend, and host world-class events. Connecting thinkers, creators, and leaders across industries.
            </p>
            <div class="pt-2 text-xs text-slate-500">
              Designed with clean simplicity &bull; Accessible everywhere
            </div>
          </div>

          <!-- Quick Links -->
          <div class="space-y-3">
            <h2 class="text-white font-semibold text-sm tracking-wider uppercase">Navigation</h2>
            <ul class="space-y-2.5 text-sm">
              <li>
                <a routerLink="/" class="hover:text-indigo-400 transition-colors">Home</a>
              </li>
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Explore Events</a>
              </li>
              <li>
                <a routerLink="/" fragment="categories" class="hover:text-indigo-400 transition-colors">Browse Categories</a>
              </li>
              <li>
                <a routerLink="/" fragment="about" class="hover:text-indigo-400 transition-colors">About Us</a>
              </li>
            </ul>
          </div>

          <!-- Categories -->
          <div class="space-y-3">
            <h2 class="text-white font-semibold text-sm tracking-wider uppercase">Categories</h2>
            <ul class="space-y-2.5 text-sm">
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Technology</a>
              </li>
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Music & Concerts</a>
              </li>
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Business & Startups</a>
              </li>
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Education & Workshops</a>
              </li>
              <li>
                <a routerLink="/" fragment="explore-events" class="hover:text-indigo-400 transition-colors">Sports & Marathon</a>
              </li>
            </ul>
          </div>

          <!-- Contact Info -->
          <div class="space-y-3">
            <h2 class="text-white font-semibold text-sm tracking-wider uppercase">Contact</h2>
            <ul class="space-y-2.5 text-sm">
              <li class="flex items-start gap-2.5">
                <svg class="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                </svg>
                <a href="mailto:contact@evently.com" class="text-slate-300 hover:text-indigo-400 transition-colors">contact@evently.com</a>
              </li>
              <li class="flex items-start gap-2.5">
                <svg class="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                </svg>
                <a href="tel:+18005550199" class="text-slate-300 hover:text-indigo-400 transition-colors">+1 (800) 555-0199</a>
              </li>
              <li class="flex items-start gap-2.5">
                <svg class="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                </svg>
                <span class="text-slate-300">San Francisco &bull; New York &bull; London</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- Bottom border and legal -->
        <div class="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {{ currentYear }} Evently Inc. All rights reserved.</p>
          <div class="flex items-center gap-6">
            <a routerLink="/" fragment="about" class="hover:text-slate-400 transition-colors">Privacy Policy</a>
            <a routerLink="/" fragment="about" class="hover:text-slate-400 transition-colors">Terms of Service</a>
            <a routerLink="/" fragment="about" class="hover:text-slate-400 transition-colors">Security</a>
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
}
