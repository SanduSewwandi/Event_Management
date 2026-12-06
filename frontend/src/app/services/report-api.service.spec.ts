import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReportApiService } from './report-api.service';

describe('ReportApiService', () => {
  let service: ReportApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReportApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('submits a report for the selected event or organizer', () => {
    service.submit({
      targetType: 'EVENT',
      targetId: 42,
      reason: 'Misleading information',
      details: 'The date shown does not match the venue schedule.',
    }).subscribe();
    const request = http.expectOne('http://localhost:8084/api/reports');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      targetType: 'EVENT',
      targetId: 42,
      reason: 'Misleading information',
      details: 'The date shown does not match the venue schedule.',
    });
    request.flush({ id: 5, status: 'PENDING' });
  });
});
