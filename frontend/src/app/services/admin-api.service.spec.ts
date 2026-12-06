import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminApiService } from './admin-api.service';

describe('AdminApiService', () => {
  let service: AdminApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends pagination and user filters to the Admin API', () => {
    service.getUsers({
      search: 'sam@example.com',
      role: 'ORGANIZER',
      active: false,
      page: 2,
      size: 10,
    }).subscribe();

    const request = http.expectOne((req) => req.url === 'http://localhost:8084/api/admin/users');
    expect(request.request.params.get('search')).toBe('sam@example.com');
    expect(request.request.params.get('role')).toBe('ORGANIZER');
    expect(request.request.params.get('active')).toBe('false');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('10');
    request.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 2,
      size: 10,
      first: false,
      last: true,
    });
  });

  it('sends the reason when suspending an account', () => {
    service.updateUserStatus(7, false, 'Policy violation').subscribe();

    const request = http.expectOne('http://localhost:8084/api/admin/users/7/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ active: false, reason: 'Policy violation' });
    request.flush({
      id: 7,
      fullName: 'Test User',
      email: 'test@example.com',
      role: 'USER',
      active: false,
      createdAt: '2026-01-01T00:00:00',
    });
  });

  it('sends event filters and a moderation reason', () => {
    service.getEvents({ search: 'conference', status: 'PUBLISHED', page: 1, size: 15 }).subscribe();
    const listing = http.expectOne((req) => req.url === 'http://localhost:8084/api/admin/events');
    expect(listing.request.params.get('search')).toBe('conference');
    expect(listing.request.params.get('status')).toBe('PUBLISHED');
    expect(listing.request.params.get('page')).toBe('1');
    listing.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 1,
      size: 15,
      first: false,
      last: true,
    });

    service.updateEventStatus(12, 'UNPUBLISHED', 'Policy review').subscribe();
    const moderation = http.expectOne('http://localhost:8084/api/admin/events/12/status');
    expect(moderation.request.method).toBe('PATCH');
    expect(moderation.request.body).toEqual({ status: 'UNPUBLISHED', reason: 'Policy review' });
    moderation.flush({ id: 12, status: 'UNPUBLISHED' });
  });

  it('sends registration search and status filters', () => {
    service.getRegistrations({
      search: 'attendee@example.com',
      status: 'CONFIRMED',
      page: 0,
      size: 20,
    }).subscribe();

    const request = http.expectOne((req) => req.url === 'http://localhost:8084/api/admin/registrations');
    expect(request.request.params.get('search')).toBe('attendee@example.com');
    expect(request.request.params.get('status')).toBe('CONFIRMED');
    request.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 0,
      size: 20,
      first: true,
      last: true,
    });
  });

  it('sends report search parameters and records a moderation decision', () => {
    service.getReports({ status: 'PENDING', search: 'spam', page: 0, size: 20 }).subscribe();
    const listing = http.expectOne((req) => req.url === 'http://localhost:8084/api/admin/reports');
    expect(listing.request.params.get('status')).toBe('PENDING');
    expect(listing.request.params.get('search')).toBe('spam');
    listing.flush({
      content: [],
      totalElements: 0,
      totalPages: 0,
      number: 0,
      size: 20,
      first: true,
      last: true,
    });

    service.reviewReport(9, 'REJECTED', 'No policy violation found.').subscribe();
    const review = http.expectOne('http://localhost:8084/api/admin/reports/9/review');
    expect(review.request.method).toBe('POST');
    expect(review.request.body).toEqual({ status: 'REJECTED', notes: 'No policy violation found.' });
    review.flush({ id: 9, status: 'REJECTED' });
  });

  it('updates the configurable ticket limit', () => {
    service.updateTicketLimit(4).subscribe();
    const request = http.expectOne('http://localhost:8084/api/admin/settings/rules');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ maxTicketsPerRegistration: 4 });
    request.flush({ maxTicketsPerRegistration: 4, categories: [], announcements: [] });
  });
});
