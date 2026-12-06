import { Component, computed, inject } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { NavbarComponent } from './components/navbar/navbar';
import { FooterComponent } from './components/footer/footer';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-slate-50/50 text-slate-800 antialiased selection:bg-indigo-500 selection:text-white">
      @if (!isAdminArea()) {
        <app-navbar></app-navbar>
      }
      <main class="flex-1">
        <router-outlet></router-outlet>
      </main>
      @if (!isAdminArea()) {
        <app-footer></app-footer>
      }
    </div>
  `,
})
export class App {
  title = 'Evently';

  private readonly router = inject(Router);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationStart ||
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError
      ),
      map((event) => {
        if (event instanceof NavigationStart) return event.url;
        if (event instanceof NavigationEnd) return event.urlAfterRedirects;
        return this.router.url;
      })
    ),
    { initialValue: this.router.url }
  );
  readonly isAdminArea = computed(() => isAdminPath(this.currentUrl()));
}

function isAdminPath(url: string): boolean {
  const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  return path === '/admin' || path.startsWith('/admin/');
}
