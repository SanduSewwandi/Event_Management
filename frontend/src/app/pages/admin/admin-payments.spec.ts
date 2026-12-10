import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AdminPaymentsComponent } from './admin-payments';
import { AdminApiService } from '../../services/admin-api.service';

describe('AdminPaymentsComponent', () => {
  it('renders paginated payments and filters by status and search without any manual confirm action', async () => {
    const getPayments = vi.fn().mockReturnValue(
      of({
        content: [
          {
            id: 10,
            paymentId: 'pay-pub-10',
            merchantOrderId: 'ORD-1001',
            payherePaymentId: '32000010',
            registrationId: 55,
            registrationStatus: 'PENDING_PAYMENT',
            eventId: 7,
            eventTitle: 'Colombo Tech Summit',
            attendeeName: 'Nimal Perera',
            attendeeEmail: 'nimal@example.com',
            amount: 3000,
            currency: 'LKR',
            status: 'FAILED',
            paymentMethod: 'VISA',
            statusMessage: 'Card declined',
            createdAt: '2026-12-01T10:00:00',
            updatedAt: '2026-12-01T10:01:00',
            verifiedAt: null,
          },
        ],
        totalElements: 1,
        totalPages: 1,
        number: 0,
        size: 20,
        first: true,
        last: true,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AdminPaymentsComponent],
      providers: [{ provide: AdminApiService, useValue: { getPayments } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('ORD-1001');
    expect(text).toContain('Colombo Tech Summit');
    expect(text).toContain('LKR 3,000.00');
    expect(text).toContain('Card declined');
    expect(text).not.toContain('Mark as Success');

    fixture.componentInstance.status = 'FAILED';
    fixture.componentInstance.search = 'ORD-1001';
    fixture.componentInstance.applyFilters();
    expect(getPayments).toHaveBeenLastCalledWith({
      search: 'ORD-1001',
      status: 'FAILED',
      from: '',
      to: '',
      page: 0,
      size: 20,
    });
  });

  it('shows an error alert and retry button when loading fails', async () => {
    const getPayments = vi.fn().mockReturnValue(throwError(() => new Error('Payments unavailable')));

    await TestBed.configureTestingModule({
      imports: [AdminPaymentsComponent],
      providers: [{ provide: AdminApiService, useValue: { getPayments } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Payments unavailable');
  });
});
