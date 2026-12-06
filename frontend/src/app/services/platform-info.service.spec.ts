import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PlatformInfoService } from './platform-info.service';

describe('PlatformInfoService', () => {
  let service: PlatformInfoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PlatformInfoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the active categories and current registration ticket limit', () => {
    service.getInfo().subscribe((info) => {
      expect(info.maxTicketsPerRegistration).toBe(3);
      expect(info.categories).toEqual(['BUSINESS', 'MUSIC']);
    });
    const request = http.expectOne('http://localhost:8084/api/platform-info');
    expect(request.request.method).toBe('GET');
    request.flush({ maxTicketsPerRegistration: 3, categories: ['BUSINESS', 'MUSIC'] });
  });
});
