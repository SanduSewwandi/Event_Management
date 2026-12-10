import { OrganizerRequestResponse } from './auth.model';

export interface AdminPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export interface AdminUser {
  id: number;
  fullName: string;
  email: string;
  role: 'USER' | 'ORGANIZER' | 'ADMIN';
  active: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  id: number;
  adminId: number;
  adminName: string;
  actionType: string;
  targetType: string;
  targetId: number | null;
  description: string;
  reason: string | null;
  occurredAt: string;
}

export interface AdminDashboard {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalOrganizers: number;
  totalEvents: number;
  publishedEvents: number;
  unpublishedEvents: number;
  totalRegistrations: number;
  pendingOrganizerRequests: number;
  recentActivity: AdminAuditLog[];
}

export type AdminEventStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'COMPLETED';

export interface AdminEvent {
  id: number;
  title: string;
  location: string;
  category: string;
  status: AdminEventStatus;
  organizerName: string;
  organizerEmail: string | null;
  registeredCount: number;
  capacity: number;
  startDateTime: string;
}

export interface AdminRegistration {
  id: number;
  eventId: number;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  ticketCount: number;
  status: 'CONFIRMED' | 'CANCELLED';
  registeredAt: string;
}

export interface AdminContentReport {
  id: number;
  targetType: 'EVENT' | 'ORGANIZER';
  targetId: number;
  targetName: string;
  reporterId: number;
  reporterName: string;
  reporterEmail: string;
  reason: string;
  details: string | null;
  status: 'PENDING' | 'REVIEWED' | 'REJECTED' | 'ACTION_TAKEN';
  reviewNotes: string | null;
  reviewerName: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AdminDailyMetric {
  day: string;
  count: number;
}

export interface AdminAnalytics {
  from: string;
  to: string;
  userGrowth: AdminDailyMetric[];
  eventCreation: AdminDailyMetric[];
  registrationTrend: AdminDailyMetric[];
  popularEvents: { eventId: number; eventTitle: string; registrations: number; tickets: number }[];
  organizerActivity: { organizerId: number; organizerName: string; events: number; registrations: number }[];
}

export interface AdminPlatformSettings {
  maxTicketsPerRegistration: number;
  categories: { category: string; enabled: boolean }[];
  announcements: AdminAnnouncement[];
}

export interface AdminAnnouncement {
  id: number;
  message: string;
  enabled: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformInfo {
  maxTicketsPerRegistration: number;
  categories: string[];
}

export interface PlatformAnnouncement {
  id: number;
  message: string;
  createdAt: string;
}

export interface AdminUserFilters {
  search?: string;
  role?: string;
  active?: boolean;
  page: number;
  size: number;
}

export interface AdminListFilters {
  search?: string;
  status?: string;
  page: number;
  size: number;
}

export interface AdminOrganizerRequestFilters {
  status?: string;
  page: number;
  size: number;
}

export type AdminOrganizerRequestPage = AdminPage<OrganizerRequestResponse>;

export type AdminPaymentStatus =
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'CHARGEDBACK'
  | 'EXPIRED'
  | 'REVIEW_REQUIRED';

export interface AdminPayment {
  id: number;
  paymentId: string;
  merchantOrderId: string;
  payherePaymentId: string | null;
  registrationId: number;
  registrationStatus: string;
  eventId: number;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  amount: number;
  currency: string;
  status: AdminPaymentStatus;
  paymentMethod: string | null;
  statusMessage: string | null;
  createdAt: string;
  updatedAt: string;
  verifiedAt: string | null;
}

export interface AdminPaymentFilters {
  search?: string;
  status?: string;
  from?: string;
  to?: string;
  page: number;
  size: number;
}
