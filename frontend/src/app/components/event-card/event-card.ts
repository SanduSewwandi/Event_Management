import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventItem } from '../../models/event.model';

@Component({
  selector: 'app-event-card',
  standalone: true,
  imports: [RouterLink],
  template: `
    <article class="group bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col h-full overflow-hidden">
      <!-- Card Image Container -->
      <div class="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-100">
        <img 
          [src]="event.imageUrl" 
          [alt]="event.title"
          loading="lazy"
          class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out" />
        
        <!-- Category Badge -->
        <div class="absolute top-3 left-3">
          <span 
            class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border backdrop-blur-xs bg-white/95 shadow-2xs"
            [class]="getCategoryBadgeClass(event.category)">
            {{ event.category }}
          </span>
        </div>

        <!-- Price Pill -->
        <div class="absolute top-3 right-3">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900/80 text-white backdrop-blur-xs shadow-2xs">
            {{ event.price }}
          </span>
        </div>
      </div>

      <!-- Card Body -->
      <div class="p-5 flex-1 flex flex-col justify-between">
        <div>
          <!-- Date & Time Row -->
          <div class="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 mb-2">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
            </svg>
            <span>{{ event.date }} &bull; {{ event.time }}</span>
          </div>

          <!-- Title -->
          <h3 class="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
            {{ event.title }}
          </h3>

          <!-- Description snippet -->
          <p class="text-sm text-slate-600 line-clamp-2 mt-1.5 leading-relaxed">
            {{ event.description }}
          </p>

          <!-- Location Row -->
          <div class="flex items-center gap-1.5 text-xs text-slate-500 mt-3.5">
            <svg class="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
            </svg>
            <span class="truncate font-medium">{{ event.venueName }} &bull; {{ event.location }}</span>
          </div>
        </div>

        <!-- Card Footer -->
        <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
          <div class="text-xs text-slate-500 flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path>
            </svg>
            <span>{{ event.attendeesCount }} attending</span>
          </div>

          <!-- View Details Link -->
          <a 
            [routerLink]="['/events', event.id]" 
            [attr.aria-label]="'View details for ' + event.title"
            class="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700 group/link">
            <span>View Details</span>
            <svg class="w-4 h-4 transition-transform group-hover/link:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
            </svg>
          </a>
        </div>
      </div>
    </article>
  `,
})
export class EventCardComponent {
  @Input({ required: true }) event!: EventItem;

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
