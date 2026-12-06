import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminAuditLog, AdminPage } from '../../models/admin.model';
import { AdminAuditLogsComponent } from './admin-audit-logs';

const AUDIT_URL = 'http://localhost:8084/api/admin/audit-logs';

describe('AdminAuditLogsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminAuditLogsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders audit entries and follows server pagination metadata', async () => {
    const fixture = TestBed.createComponent(AdminAuditLogsComponent);
    fixture.detectChanges();

    const firstRequest = expectAuditRequest(http);
    expect(firstRequest.request.params.get('page')).toBe('0');
    expect(firstRequest.request.params.get('size')).toBe('20');
    firstRequest.flush(auditPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Test Admin');
    expect(fixture.nativeElement.textContent).toContain('41 entries');
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 3');
    expect(fixture.componentInstance.loading).toBe(false);

    fixture.componentInstance.goToPage(1);
    const secondRequest = expectAuditRequest(http);
    expect(secondRequest.request.params.get('page')).toBe('1');
    secondRequest.flush(auditPage(1));
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Page 2 of 3');
    expect(fixture.componentInstance.logs.number).toBe(1);
    expect(fixture.componentInstance.logs.size).toBe(20);
    fixture.destroy();
  });

  it('shows an empty state for an empty audit page', async () => {
    const fixture = TestBed.createComponent(AdminAuditLogsComponent);
    fixture.detectChanges();
    expectAuditRequest(http).flush(auditPage(0, 0, 0, []));

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain(
      'No administrative activity is recorded.'
    );
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();
  });

  it('shows read errors, completes loading, and retries', async () => {
    const fixture = TestBed.createComponent(AdminAuditLogsComponent);
    fixture.detectChanges();
    expectAuditRequest(http).flush(
      { message: 'Audit history is unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Audit history is unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Audit history could not be loaded.');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectAuditRequest(http).flush(auditPage());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Test Admin');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });
});

function auditRecord(): AdminAuditLog {
  return {
    id: 51,
    adminId: 1,
    adminName: 'Test Admin',
    actionType: 'UPDATE_USER',
    targetType: 'USER',
    targetId: 9,
    description: 'Updated the account role',
    reason: 'Reviewed access',
    occurredAt: '2026-12-01T10:00:00',
  };
}

function auditPage(
  number = 0,
  totalElements = 41,
  totalPages = 3,
  content: AdminAuditLog[] = [auditRecord()]
): AdminPage<AdminAuditLog> {
  return {
    content,
    totalElements,
    totalPages,
    number,
    size: 20,
    first: number === 0,
    last: number >= totalPages - 1,
  };
}

function expectAuditRequest(http: HttpTestingController) {
  return http.expectOne((request) => request.url === AUDIT_URL);
}
