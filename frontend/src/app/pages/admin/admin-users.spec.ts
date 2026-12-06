import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPage, AdminUser } from '../../models/admin.model';
import { AdminUsersComponent } from './admin-users';

const USERS_URL = 'http://localhost:8084/api/admin/users';

describe('AdminUsersComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminUsersComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders users from a Spring Data page and follows its pagination metadata', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[aria-label="Loading users"]')
    ).not.toBeNull();
    const firstRequest = expectUsersRequest(http);
    expect(firstRequest.request.params.get('page')).toBe('0');
    expect(firstRequest.request.params.get('size')).toBe('20');
    firstRequest.flush(usersPage());
    await fixture.whenStable();

    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(20);
    expect(
      fixture.nativeElement.querySelector('[aria-label="Loading users"]')
    ).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('User 1');
    expect(fixture.nativeElement.textContent).toContain('416 accounts');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 21');
    expect(fixture.componentInstance.loading).toBe(false);

    const buttons = fixture.nativeElement.querySelectorAll(
      'button'
    ) as NodeListOf<HTMLButtonElement>;
    const nextButton = Array.from(buttons).find(
      (button) => button.textContent?.trim() === 'Next'
    ) as HTMLButtonElement;
    expect(nextButton.disabled).toBe(false);
    nextButton.click();

    const secondRequest = expectUsersRequest(http);
    expect(secondRequest.request.params.get('page')).toBe('1');
    expect(secondRequest.request.params.get('size')).toBe('20');
    secondRequest.flush(usersPage(1));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Page 2 of 21');
    expect(fixture.componentInstance.users.number).toBe(1);
    expect(fixture.componentInstance.users.size).toBe(20);
    fixture.destroy();
  });

  it('shows an empty state for a successful page with no content', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();
    expectUsersRequest(http).flush(usersPage(0, 0, 0, 20, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No users found');
    expect(
      fixture.nativeElement.querySelector('[aria-label="Loading users"]')
    ).toBeNull();
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('sends search, role, account-status, and pagination filters', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();
    expectUsersRequest(http).flush(usersPage(0, 0, 0, 20, []));
    await fixture.whenStable();

    fixture.componentInstance.search = 'organizer@example.com';
    fixture.componentInstance.role = 'ORGANIZER';
    fixture.componentInstance.activeFilter = 'false';
    fixture.componentInstance.applyFilters();

    const request = expectUsersRequest(http);
    expect(request.request.params.get('search')).toBe('organizer@example.com');
    expect(request.request.params.get('role')).toBe('ORGANIZER');
    expect(request.request.params.get('active')).toBe('false');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');
    request.flush(usersPage(0, 0, 0, 20, []));
    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('ends loading after API errors, displays the message, and retries', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();
    expectUsersRequest(http).flush(
      { message: 'User data is temporarily unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'User data is temporarily unavailable.'
    );
    expect(fixture.nativeElement.textContent).toContain('User data could not be loaded.');
    expect(
      fixture.nativeElement.querySelector('[aria-label="Loading users"]')
    ).toBeNull();

    const retryButton = fixture.nativeElement.querySelector(
      '[role="alert"] button'
    ) as HTMLButtonElement;
    retryButton.click();
    fixture.detectChanges();
    expectUsersRequest(http).flush(usersPage(0, 0, 0, 20, []));
    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No users found');
    fixture.destroy();
  });

  it('refreshes after role and status changes and clears saving state', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();
    expectUsersRequest(http).flush(usersPage(0, 1, 1, 20, [userRecord()]));
    await fixture.whenStable();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(window, 'prompt').mockReturnValue('Account review complete');

    fixture.componentInstance.changeRole(userRecord(), 'ORGANIZER');
    const roleUpdate = http.expectOne(`${USERS_URL}/1/role`);
    expect(roleUpdate.request.body).toEqual({ role: 'ORGANIZER' });
    roleUpdate.flush(userRecord({ role: 'ORGANIZER' }));
    expectUsersRequest(http).flush(
      usersPage(0, 1, 1, 20, [userRecord({ role: 'ORGANIZER' })])
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Role updated for Test User.');

    fixture.componentInstance.toggleStatus(userRecord({ role: 'ORGANIZER' }));
    const statusUpdate = http.expectOne(`${USERS_URL}/1/status`);
    expect(statusUpdate.request.body).toEqual({
      active: false,
      reason: 'Account review complete',
    });
    statusUpdate.flush(userRecord({ role: 'ORGANIZER', active: false }));
    expectUsersRequest(http).flush(
      usersPage(0, 1, 1, 20, [userRecord({ role: 'ORGANIZER', active: false })])
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      "Test User's account was suspended."
    );
    expect(fixture.nativeElement.textContent).toContain('Suspended');
    fixture.destroy();
  });

  it('displays mutation failures while keeping loaded user data visible', async () => {
    const fixture = TestBed.createComponent(AdminUsersComponent);
    fixture.detectChanges();
    expectUsersRequest(http).flush(
      usersPage(0, 1, 1, 20, [userRecord({ active: false })])
    );
    await fixture.whenStable();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    fixture.componentInstance.toggleStatus(userRecord({ active: false }));
    http.expectOne(`${USERS_URL}/1/status`).flush(
      { message: 'Account status update failed.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();

    expect(fixture.componentInstance.savingId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Account status update failed.');
    expect(fixture.nativeElement.textContent).not.toContain('User data could not be loaded.');
    expect(fixture.nativeElement.textContent).toContain('Test User');
    fixture.destroy();
  });
});

function userRecord(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 1,
    fullName: 'Test User',
    email: 'user@example.com',
    role: 'USER',
    active: true,
    createdAt: '2026-01-01T00:00:00',
    ...overrides,
  };
}

function usersPage(
  number = 0,
  totalElements = 416,
  totalPages = 21,
  size = 20,
  content: AdminUser[] = Array.from({ length: size }, (_, index) =>
    userRecord({
      id: number * size + index + 1,
      fullName: `User ${number * size + index + 1}`,
      email: `user${number * size + index + 1}@example.com`,
    })
  )
): AdminPage<AdminUser> {
  return {
    content,
    totalElements,
    totalPages,
    number,
    size,
    first: number === 0,
    last: number >= totalPages - 1,
  };
}

function expectUsersRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === USERS_URL);
}
