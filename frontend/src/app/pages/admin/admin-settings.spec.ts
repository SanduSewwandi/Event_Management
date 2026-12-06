import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AdminAnnouncement,
  AdminPlatformSettings,
} from '../../models/admin.model';
import { AdminSettingsComponent } from './admin-settings';

const SETTINGS_URL = 'http://localhost:8084/api/admin/settings';

describe('AdminSettingsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminSettingsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders configured categories and announcements and handles empty collections', async () => {
    const fixture = TestBed.createComponent(AdminSettingsComponent);
    fixture.detectChanges();
    expectSettingsRequest(http).flush(settingsResponse());

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Registration rules');
    expect(fixture.nativeElement.textContent).toContain('MUSIC');
    expect(fixture.nativeElement.textContent).toContain('Scheduled maintenance');
    expect(fixture.componentInstance.ticketLimit).toBe(4);
    expect(fixture.componentInstance.loading).toBe(false);
    fixture.destroy();

    const emptyFixture = TestBed.createComponent(AdminSettingsComponent);
    emptyFixture.detectChanges();
    expectSettingsRequest(http).flush(settingsResponse({ categories: [], announcements: [] }));
    await emptyFixture.whenStable();

    expect(emptyFixture.nativeElement.textContent).toContain('No event categories are configured.');
    expect(emptyFixture.nativeElement.textContent).toContain('No announcements have been created.');
    expect(emptyFixture.componentInstance.loading).toBe(false);
    emptyFixture.destroy();
  });

  it('displays a settings read error and retries the request', async () => {
    const fixture = TestBed.createComponent(AdminSettingsComponent);
    fixture.detectChanges();
    expectSettingsRequest(http).flush(
      { message: 'Platform settings are unavailable.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    await fixture.whenStable();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Platform settings are unavailable.');
    expect(fixture.nativeElement.textContent).toContain('Platform settings could not be loaded.');
    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    expectSettingsRequest(http).flush(settingsResponse());
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('MUSIC');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('completes registration-rule and announcement saves and retries a failed save', async () => {
    const fixture = TestBed.createComponent(AdminSettingsComponent);
    fixture.detectChanges();
    expectSettingsRequest(http).flush(settingsResponse());
    await fixture.whenStable();

    fixture.componentInstance.ticketLimit = 6;
    fixture.componentInstance.saveTicketLimit();
    const rule = http.expectOne(`${SETTINGS_URL}/rules`);
    expect(rule.request.body).toEqual({ maxTicketsPerRegistration: 6 });
    rule.flush(settingsResponse({ maxTicketsPerRegistration: 6 }));
    await fixture.whenStable();
    expect(fixture.componentInstance.saving).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Registration rule saved.');

    fixture.componentInstance.newAnnouncement = 'Scheduled maintenance';
    fixture.componentInstance.announcementEnabled = true;
    fixture.componentInstance.createAnnouncement();
    const create = http.expectOne(`${SETTINGS_URL}/announcements`);
    expect(create.request.body).toEqual({
      message: 'Scheduled maintenance',
      enabled: true,
    });
    create.flush(settingsResponse({
      announcements: [
        announcementRecord({ message: 'Scheduled maintenance', enabled: true }),
      ],
    }));
    await fixture.whenStable();
    expect(fixture.componentInstance.saving).toBe(false);
    expect(fixture.componentInstance.newAnnouncement).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Announcement saved.');

    fixture.componentInstance.ticketLimit = 7;
    fixture.componentInstance.saveTicketLimit();
    http.expectOne(`${SETTINGS_URL}/rules`).flush(
      { message: 'Registration rule could not be saved.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.saving).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Registration rule could not be saved.');

    const retry = fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement;
    retry.click();
    fixture.detectChanges();
    const retryRule = http.expectOne(`${SETTINGS_URL}/rules`);
    expect(retryRule.request.body).toEqual({ maxTicketsPerRegistration: 7 });
    retryRule.flush(settingsResponse({ maxTicketsPerRegistration: 7 }));
    await fixture.whenStable();
    expect(fixture.componentInstance.saving).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });

  it('updates category and announcement state and retries mutation failures without extra reads', async () => {
    const fixture = TestBed.createComponent(AdminSettingsComponent);
    fixture.detectChanges();
    expectSettingsRequest(http).flush(settingsResponse());
    await fixture.whenStable();

    fixture.componentInstance.toggleCategory('MUSIC', false);
    const category = http.expectOne(`${SETTINGS_URL}/categories/MUSIC`);
    expect(category.request.body).toEqual({ enabled: false });
    category.flush(
      settingsResponse({
        categories: [{ category: 'MUSIC', enabled: false }],
      })
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.savingCategory).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Category setting saved.');

    fixture.componentInstance.toggleCategory('MUSIC', true);
    http.expectOne(`${SETTINGS_URL}/categories/MUSIC`).flush(
      { message: 'Category update failed.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.savingCategory).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Category update failed.');
    http.expectNone((request) => request.url === SETTINGS_URL);

    const categoryRetry = fixture.nativeElement.querySelector(
      '[role="alert"] button'
    ) as HTMLButtonElement;
    categoryRetry.click();
    fixture.detectChanges();
    http.expectOne(`${SETTINGS_URL}/categories/MUSIC`).flush(
      settingsResponse({ categories: [{ category: 'MUSIC', enabled: true }] })
    );
    await fixture.whenStable();

    const announcement = announcementRecord({ enabled: true });
    fixture.componentInstance.toggleAnnouncement(announcement);
    const toggle = http.expectOne(`${SETTINGS_URL}/announcements/9`);
    expect(toggle.request.body).toEqual({
      message: 'Scheduled maintenance',
      enabled: false,
    });
    toggle.flush(settingsResponse({
      announcements: [announcementRecord({ enabled: false })],
    }));
    await fixture.whenStable();

    expect(fixture.componentInstance.savingAnnouncementId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Announcement status updated.');

    const currentAnnouncement = fixture.componentInstance.settings!.announcements[0];
    fixture.componentInstance.toggleAnnouncement(currentAnnouncement);
    http.expectOne(`${SETTINGS_URL}/announcements/9`).flush(
      { message: 'Announcement status update failed.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.savingAnnouncementId).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Announcement status update failed.'
    );

    const announcementRetry = fixture.nativeElement.querySelector(
      '[role="alert"] button'
    ) as HTMLButtonElement;
    announcementRetry.click();
    fixture.detectChanges();
    const retryAnnouncement = http.expectOne(`${SETTINGS_URL}/announcements/9`);
    expect(retryAnnouncement.request.body).toEqual({
      message: 'Scheduled maintenance',
      enabled: true,
    });
    retryAnnouncement.flush(
      settingsResponse({ announcements: [announcementRecord({ enabled: true })] })
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.savingAnnouncementId).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  });
});

function announcementRecord(
  overrides: Partial<AdminAnnouncement> = {}
): AdminAnnouncement {
  return {
    id: 9,
    message: 'Scheduled maintenance',
    enabled: false,
    createdBy: 'Test Admin',
    createdAt: '2026-12-01T10:00:00',
    updatedAt: '2026-12-01T10:00:00',
    ...overrides,
  };
}

function settingsResponse(
  overrides: Partial<AdminPlatformSettings> = {}
): AdminPlatformSettings {
  return {
    maxTicketsPerRegistration: 4,
    categories: [
      { category: 'MUSIC', enabled: true },
      { category: 'TECHNOLOGY', enabled: true },
    ],
    announcements: [announcementRecord()],
    ...overrides,
  };
}

function expectSettingsRequest(http: HttpTestingController) {
  return http.expectOne(SETTINGS_URL);
}
