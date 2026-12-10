export interface EventItem {
  id: string;
  title: string;
  description: string;
  category: 'Technology' | 'Music' | 'Business' | 'Education' | 'Sports' | 'Art & Culture' | 'Community' | 'Other';
  date: string;
  time: string;
  endDate?: string;
  endTime?: string;
  location: string;
  venueName: string;
  price: string;
  imageUrl: string;
  organizer: string;
  organizerId?: number;
  attendeesCount: number;
  featured: boolean;
  capacity?: number;
  availableSeats?: number;
  ticketPrice?: number | null;
  ticketCurrency?: 'LKR' | 'USD' | string;
  status?: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'COMPLETED';
  eventType?: 'PHYSICAL' | 'ONLINE' | 'HYBRID';
  onlineMeetingLink?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  count: number;
  icon: string;
  description: string;
}

/** Matches the Spring Boot Event entity as serialized to JSON */
export interface ApiEvent {
  id: number;
  title: string;
  description: string;
  startDateTime: string; // ISO-8601 LocalDateTime e.g. "2026-11-14T09:00:00"
  endDateTime?: string;
  location: string;
  eventType?: 'PHYSICAL' | 'ONLINE' | 'HYBRID';
  onlineMeetingLink?: string;
  posterUrl?: string;
  ticketPrice?: number | null;
  ticketCurrency?: 'LKR' | 'USD' | string;
  category: 'TECHNOLOGY' | 'EDUCATION' | 'BUSINESS' | 'MUSIC' | 'SPORTS' | 'ART_AND_CULTURE' | 'COMMUNITY' | 'OTHER';
  capacity: number;
  status?: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'COMPLETED';
  organizerId?: number;
  organizerName?: string;
  registeredCount?: number;
  availableSeats?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventCreateUpdateDto {
  title: string;
  description: string;
  startDateTime: string;
  endDateTime?: string;
  location: string;
  eventType: 'PHYSICAL' | 'ONLINE' | 'HYBRID';
  onlineMeetingLink?: string;
  posterUrl?: string;
  ticketPrice: number | null;
  ticketCurrency?: 'LKR' | 'USD' | string;
  category: 'TECHNOLOGY' | 'EDUCATION' | 'BUSINESS' | 'MUSIC' | 'SPORTS' | 'ART_AND_CULTURE' | 'COMMUNITY' | 'OTHER';
  capacity: number;
  status?: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'COMPLETED';
}

export interface OrganizerDashboardStats {
  totalEvents: number;
  publishedEvents: number;
  draftEvents: number;
  totalRegistrations: number;
  recentEvents: ApiEvent[];
}

/** Matches the Spring Boot RegistrationResponse record */
export interface ApiRegistrationResponse {
  id: number;
  eventId: number;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  ticketCount?: number;
  status: 'CONFIRMED' | 'CANCELLED' | 'PENDING_PAYMENT' | 'EXPIRED';
  registeredAt: string; // ISO-8601
}

/** Matches the Spring Boot RegistrationRequest record */
export interface ApiRegistrationRequest {
  attendeeName: string;
  attendeeEmail: string;
  ticketCount?: number;
}
