import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, catchError, BehaviorSubject, tap, throwError } from 'rxjs';
import {
  EventItem,
  CategoryItem,
  ApiEvent,
  EventCreateUpdateDto,
  OrganizerDashboardStats,
  ApiRegistrationResponse,
} from '../models/event.model';

const API_BASE = 'http://localhost:8084/api';

/** Maps backend ENUM string → UI display name */
const CATEGORY_LABEL: Record<string, EventItem['category']> = {
  TECHNOLOGY: 'Technology',
  EDUCATION: 'Education',
  BUSINESS: 'Business',
  MUSIC: 'Music',
  SPORTS: 'Sports',
  ART_AND_CULTURE: 'Art & Culture',
  COMMUNITY: 'Community',
  OTHER: 'Other',
};

const API_CATEGORY: Record<string, string> = {
  Technology: 'TECHNOLOGY',
  Education: 'EDUCATION',
  Business: 'BUSINESS',
  Music: 'MUSIC',
  Sports: 'SPORTS',
  'Art & Culture': 'ART_AND_CULTURE',
  Community: 'COMMUNITY',
  Other: 'OTHER',
};

/** Per-category Unsplash images so cards always look great */
const CATEGORY_IMAGES: Record<string, string> = {
  TECHNOLOGY:
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80',
  EDUCATION:
    'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=800&q=80',
  BUSINESS:
    'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=800&q=80',
  MUSIC:
    'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
  SPORTS:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=80',
  ART_AND_CULTURE:
    'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=800&q=80',
  COMMUNITY:
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80',
  OTHER:
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80',
};

/** Converts a Spring Boot LocalDateTime ISO string to a readable date */
function formatDate(isoDateTime?: string): string {
  if (!isoDateTime) return '';
  const d = new Date(isoDateTime);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Extracts time portion from ISO datetime */
function formatTime(isoDateTime?: string): string {
  if (!isoDateTime) return '';
  const d = new Date(isoDateTime);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPrice(ticketPrice?: number | null, ticketCurrency = 'USD'): string {
  if (ticketPrice == null) return 'Price not set';
  if (ticketPrice === 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: ticketCurrency,
  }).format(ticketPrice);
}

/** Converts a backend ApiEvent to the frontend EventItem shape */
export function mapApiEventToItem(api: ApiEvent): EventItem {
  const category = CATEGORY_LABEL[api.category] ?? 'Other';
  const displayImage =
    api.posterUrl && api.posterUrl.trim().length > 5
      ? api.posterUrl.trim()
      : CATEGORY_IMAGES[api.category] ?? CATEGORY_IMAGES['OTHER'];

  return {
    id: String(api.id),
    title: api.title,
    description: api.description,
    category,
    date: formatDate(api.startDateTime),
    time: formatTime(api.startDateTime),
    endDate: formatDate(api.endDateTime),
    endTime: formatTime(api.endDateTime),
    location: api.location,
    venueName: api.location,
    price: formatPrice(api.ticketPrice, api.ticketCurrency ?? 'USD'),
    ticketPrice: api.ticketPrice,
    ticketCurrency: api.ticketCurrency ?? 'USD',
    imageUrl: displayImage,
    organizer: api.organizerName ?? 'Evently Organizer',
    organizerId: api.organizerId,
    attendeesCount: api.registeredCount ?? 0,
    featured: false,
    capacity: api.capacity,
    availableSeats: api.availableSeats,
    status: api.status ?? 'PUBLISHED',
    eventType: api.eventType ?? 'PHYSICAL',
    onlineMeetingLink: api.onlineMeetingLink,
  };
}

@Injectable({
  providedIn: 'root',
})
export class EventService {
  private readonly http = inject(HttpClient);

  // Cached events so search/filter works without re-fetching
  private readonly _events$ = new BehaviorSubject<EventItem[]>([]);
  readonly events$ = this._events$.asObservable();

  private readonly categories: CategoryItem[] = [
    {
      id: 'all',
      name: 'All',
      count: 0,
      icon: 'sparkles',
      description: 'Explore all upcoming gatherings across every topic',
    },
    {
      id: 'technology',
      name: 'Technology',
      count: 0,
      icon: 'cpu',
      description: 'AI, cloud, software engineering, and hardware breakthroughs',
    },
    {
      id: 'music',
      name: 'Music',
      count: 0,
      icon: 'music',
      description: 'Concerts, festivals, acoustic sessions, and orchestras',
    },
    {
      id: 'business',
      name: 'Business',
      count: 0,
      icon: 'briefcase',
      description: 'Founders forums, investor summits, and networking events',
    },
    {
      id: 'education',
      name: 'Education',
      count: 0,
      icon: 'academic',
      description: 'Interactive workshops, bootcamps, and masterclasses',
    },
    {
      id: 'sports',
      name: 'Sports',
      count: 0,
      icon: 'trophy',
      description: 'Marathons, tournaments, fitness expos, and athletics',
    },
    {
      id: 'art-and-culture',
      name: 'Art & Culture',
      count: 0,
      icon: 'sparkles',
      description: 'Creative showcases, cultural gatherings, and exhibitions',
    },
    {
      id: 'community',
      name: 'Community',
      count: 0,
      icon: 'sparkles',
      description: 'Local gatherings and community-led experiences',
    },
    {
      id: 'other',
      name: 'Other',
      count: 0,
      icon: 'sparkles',
      description: 'Discover events across more interests and topics',
    },
  ];

  // ── Public Event Discovery ────────────────────────────────────────────────

  /** Fetch all published events from the backend, cache them, return mapped EventItem[] */
  fetchEvents(category?: string): Observable<EventItem[]> {
    const apiCategory = category && category !== 'All' ? API_CATEGORY[category] : undefined;
    const options = apiCategory
      ? { params: new HttpParams().set('category', apiCategory) }
      : {};

    return this.http.get<ApiEvent[]>(`${API_BASE}/events`, options).pipe(
      map((apiEvents) => apiEvents.map(mapApiEventToItem)),
      tap((items) => {
        this._events$.next(items);
        if (!apiCategory) this.updateCategoryCounts(items);
      }),
      catchError((err) => {
        console.error('[EventService] Failed to fetch events:', err);
        return throwError(() => err);
      })
    );
  }

  /** Fetch a single event by numeric ID from the backend */
  fetchEventById(id: number): Observable<EventItem> {
    return this.http.get<ApiEvent>(`${API_BASE}/events/${id}`).pipe(
      map((api) => mapApiEventToItem(api))
    );
  }

  // ── Organizer Dashboard & Management APIs ─────────────────────────────────

  getOrganizerStats(): Observable<OrganizerDashboardStats> {
    return this.http.get<OrganizerDashboardStats>(`${API_BASE}/organizer/stats`);
  }

  getOrganizerEvents(status?: string): Observable<ApiEvent[]> {
    const url = status
      ? `${API_BASE}/organizer/events?status=${status}`
      : `${API_BASE}/organizer/events`;
    return this.http.get<ApiEvent[]>(url);
  }

  getOrganizerEventById(id: number): Observable<ApiEvent> {
    return this.http.get<ApiEvent>(`${API_BASE}/organizer/events/${id}`);
  }

  createOrganizerEvent(event: EventCreateUpdateDto): Observable<ApiEvent> {
    return this.http.post<ApiEvent>(`${API_BASE}/organizer/events`, event);
  }

  updateOrganizerEvent(id: number, event: EventCreateUpdateDto): Observable<ApiEvent> {
    return this.http.put<ApiEvent>(`${API_BASE}/organizer/events/${id}`, event);
  }

  publishOrganizerEvent(id: number): Observable<ApiEvent> {
    return this.http.patch<ApiEvent>(`${API_BASE}/organizer/events/${id}/publish`, {});
  }

  unpublishOrganizerEvent(id: number): Observable<ApiEvent> {
    return this.http.patch<ApiEvent>(`${API_BASE}/organizer/events/${id}/unpublish`, {});
  }

  deleteOrganizerDraftEvent(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/organizer/events/${id}`);
  }

  getOrganizerEventRegistrations(id: number): Observable<ApiRegistrationResponse[]> {
    return this.http.get<ApiRegistrationResponse[]>(
      `${API_BASE}/organizer/events/${id}/registrations`
    );
  }

  // ── User Registrations APIs ───────────────────────────────────────────────

  getMyRegistrations(): Observable<ApiRegistrationResponse[]> {
    return this.http.get<ApiRegistrationResponse[]>(
      `${API_BASE}/registrations/my-registrations`
    );
  }

  cancelRegistration(id: number): Observable<ApiRegistrationResponse> {
    return this.http.patch<ApiRegistrationResponse>(
      `${API_BASE}/registrations/${id}/cancel`,
      {}
    );
  }

  // ── Synchronous helpers (operate on cached _events$ value) ─────────────────

  getEvents(): EventItem[] {
    return [...this._events$.getValue()];
  }

  getFeaturedEvents(): EventItem[] {
    return this._events$.getValue().filter((e) => e.featured);
  }

  getEventById(id: string): EventItem | undefined {
    return this._events$.getValue().find((e) => e.id === id);
  }

  getCategories(): CategoryItem[] {
    return [...this.categories];
  }

  searchEvents(titleQuery = '', locationQuery = '', category = 'All'): EventItem[] {
    const cleanTitle = titleQuery.trim().toLowerCase();
    const cleanLocation = locationQuery.trim().toLowerCase();
    const cleanCategory = category.trim();

    return this._events$.getValue().filter((event) => {
      const matchesTitle =
        !cleanTitle ||
        event.title.toLowerCase().includes(cleanTitle) ||
        event.description.toLowerCase().includes(cleanTitle) ||
        event.organizer.toLowerCase().includes(cleanTitle);

      const matchesLocation =
        !cleanLocation ||
        event.location.toLowerCase().includes(cleanLocation) ||
        event.venueName.toLowerCase().includes(cleanLocation);

      const matchesCategory =
        !cleanCategory ||
        cleanCategory === 'All' ||
        event.category.toLowerCase() === cleanCategory.toLowerCase();

      return matchesTitle && matchesLocation && matchesCategory;
    });
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private updateCategoryCounts(items: EventItem[]): void {
    const totalAll = items.length;
    this.categories[0].count = totalAll;
    this.categories.slice(1).forEach((category) => {
      category.count = items.filter((event) => event.category === category.name).length;
    });
  }
}
