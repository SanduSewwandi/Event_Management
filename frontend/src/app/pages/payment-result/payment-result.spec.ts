import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { PaymentApiService } from '../../services/payment-api.service';
import { PaymentResultComponent } from './payment-result';

describe('PaymentResultComponent', () => {
  afterEach(() => {
    sessionStorage.removeItem('evently_session');
  });

  it('requires sign-in for private payment status and does not query by guest reference', async () => {
    const getStatus = vi.fn();
    await TestBed.configureTestingModule({
      imports: [PaymentResultComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap({ paymentId: 'private-id', registrationId: '8' })),
          },
        },
        { provide: AuthService, useValue: { currentUser: () => null } },
        { provide: PaymentApiService, useValue: { getStatus } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PaymentResultComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.requiresSignIn).toBe(true);
    expect(fixture.componentInstance.registrationId).toBe(8);
    expect(getStatus).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('must be claimed through email verification');
    fixture.destroy();
  });

  it('shows only Evently backend status, never a success query parameter', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentResultComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap({
              paymentId: 'private-id',
              status: 'success',
            })),
          },
        },
        { provide: AuthService, useValue: { currentUser: () => ({ id: 1 }) } },
        {
          provide: PaymentApiService,
          useValue: {
            getStatus: vi.fn(() => of({
              paymentId: 'private-id',
              registrationId: 8,
              eventId: 2,
              eventTitle: 'Backend event',
              amount: 1500,
              currency: 'LKR',
              status: 'PENDING',
              registrationStatus: 'PENDING_PAYMENT',
              statusMessage: null,
              createdAt: '2026-12-01T10:00:00',
              verifiedAt: null,
              retryAllowed: false,
            })),
          },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PaymentResultComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.payment?.status).toBe('PENDING');
    expect(fixture.nativeElement.textContent).toContain('PENDING');
    expect(fixture.nativeElement.querySelector('a[href="/my-tickets"]')).toBeNull();
    fixture.destroy();
  });
});
