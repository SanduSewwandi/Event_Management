import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiEvent } from '../../models/event.model';
import { authInterceptor } from '../../services/auth.interceptor';
import { RegisterComponent } from './register';

const API = 'http://localhost:8084/api';
const testEvent: ApiEvent = {
  id: 1,
  title: 'Test event',
  description: 'Event used in registration tests',
  startDateTime: '2026-12-10T10:00:00',
  location: 'Test venue',
  category: 'TECHNOLOGY',
  capacity: 20,
  availableSeats: 10,
  ticketPrice: 0,
  organizerName: 'Test organizer',
  status: 'PUBLISHED',
};

describe('RegisterComponent', () => {
  beforeEach(async () => {
    sessionStorage.removeItem('evently_session');
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '1' })) },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem('evently_session');
  });

  function startFixture(
    maxTickets = 5,
    setup?: (component: RegisterComponent) => void,
  ): {
    fixture: ComponentFixture<RegisterComponent>;
    http: HttpTestingController;
  } {
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    setup?.(fixture.componentInstance);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: maxTickets,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/events/1`).flush(testEvent);
    fixture.detectChanges();
    return { fixture, http };
  }

  it('renders actual event data and finishes both initial requests', () => {
    const { fixture } = startFixture();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.platformInfoLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Test event');
    expect(fixture.nativeElement.textContent).toContain('Free');
    expect(fixture.componentInstance.calculateTotal()).toBe('Free');
  });

  it('caps the configured ticket quantity at five', () => {
    const { fixture } = startFixture(20);
    expect(fixture.componentInstance.maxTickets).toBe(5);
    fixture.componentInstance.changeTicketCount(10);
    expect(fixture.componentInstance.ticketCount).toBe(1);
    fixture.componentInstance.changeTicketCount(1);
    expect(fixture.componentInstance.ticketCount).toBe(2);
  });

  it('posts the registration and shows backend errors without losing form state', async () => {
    const { fixture, http } = startFixture(5, (component) => {
      component.fullName = 'Guest User';
      component.email = 'guest@example.com';
      component.agreeTerms = true;
    });

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne(`${API}/registrations/events/1`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      attendeeName: 'Guest User',
      attendeeEmail: 'guest@example.com',
      ticketCount: 1,
    });
    const backendMessage = 'This email is already registered for the event';
    request.flush(
      { status: 409, message: backendMessage },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.submitting).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(backendMessage);
  });

  it('routes to confirmation only after the backend confirms registration', async () => {
    const { fixture, http } = startFixture(5, (component) => {
      component.fullName = 'Guest User';
      component.email = 'guest@example.com';
      component.agreeTerms = true;
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    http.expectOne(`${API}/registrations/events/1`).flush({
      id: 12,
      eventId: 1,
      eventTitle: testEvent.title,
      attendeeName: 'Guest User',
      attendeeEmail: 'guest@example.com',
      ticketCount: 1,
      status: 'CONFIRMED',
      registeredAt: '2026-12-03T10:00:00',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.submitting).toBe(false);
    expect(navigate).toHaveBeenCalledWith(
      ['/registration-success'],
      expect.objectContaining({ state: expect.objectContaining({ record: expect.any(Object) }) }),
    );
  });

  it('prefills the authenticated profile and sends the session token without a user ID', () => {
    sessionStorage.setItem(
      'evently_session',
      JSON.stringify({
        id: 42,
        fullName: 'Signed-in User',
        email: 'signed-in@example.com',
        role: 'USER',
        token: 'registration-session-token',
        message: '',
      }),
    );
    const { fixture, http } = startFixture(5, (component) => {
      component.agreeTerms = true;
    });

    expect(fixture.componentInstance.fullName).toBe('Signed-in User');
    expect(fixture.componentInstance.email).toBe('signed-in@example.com');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne(`${API}/registrations/events/1`);
    expect(request.request.headers.get('Authorization')).toBe(
      'Bearer registration-session-token',
    );
    expect(request.request.body).not.toHaveProperty('userId');
    request.flush({
      id: 15,
      eventId: 1,
      eventTitle: testEvent.title,
      attendeeName: 'Signed-in User',
      attendeeEmail: 'signed-in@example.com',
      ticketCount: 1,
      status: 'CONFIRMED',
      registeredAt: '2026-12-03T10:00:00',
    });
  });

  it('shows ticket-setting errors, clears loading, and allows retry', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush(
      { message: 'Ticket settings unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    http.expectOne(`${API}/events/1`).flush(testEvent);
    fixture.detectChanges();

    expect(fixture.componentInstance.platformInfoLoading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Ticket settings unavailable.');
    expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(true);

    fixture.componentInstance.loadPlatformInfo();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 3,
      categories: ['TECHNOLOGY'],
    });
    fixture.detectChanges();
    expect(fixture.componentInstance.platformInfoError).toBe('');
    expect(fixture.componentInstance.maxTickets).toBe(3);
  });

  it('shows an event API failure and retries by event ID', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/events/1`).flush(
      { message: 'Event API unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Event API unavailable.');
    fixture.componentInstance.retryLoadEvent();
    http.expectOne(`${API}/events/1`).flush(testEvent);
    fixture.detectChanges();
    expect(fixture.componentInstance.event?.id).toBe('1');
  });

  it('disables registration when the event has no remaining seats', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/events/1`).flush({ ...testEvent, availableSeats: 0 });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(true);
  });

  it('uses PayHere hosted checkout for LKR events without posting prices from the browser', () => {
    const paidEvent = { ...testEvent, ticketPrice: 1500, ticketCurrency: 'LKR' as const };
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.fullName = 'Guest User';
    fixture.componentInstance.email = 'guest@example.com';
    fixture.componentInstance.phone = '+94771234567';
    fixture.componentInstance.billingAddress = '1 Main Street';
    fixture.componentInstance.billingCity = 'Colombo';
    fixture.componentInstance.billingCountry = 'Sri Lanka';
    fixture.componentInstance.agreeTerms = true;
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/events/1`).flush(paidEvent);
    fixture.detectChanges();
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});

    fixture.componentInstance.onSubmit();

    const request = http.expectOne(`${API}/payments/events/1/initiate`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      attendeeName: 'Guest User',
      attendeeEmail: 'guest@example.com',
      phone: '+94771234567',
      address: '1 Main Street',
      city: 'Colombo',
      country: 'Sri Lanka',
      ticketCount: 1,
    });
    expect(request.request.body).not.toHaveProperty('amount');
    request.flush({
      paymentId: 'opaque-payment-id',
      registrationId: 31,
      checkoutUrl: 'https://sandbox.payhere.lk/pay/checkout',
      checkoutFields: { merchant_id: 'test', amount: '1500.00', hash: 'HASH' },
    });
    expect(submit).toHaveBeenCalled();
    expect(document.querySelector('form[action="https://sandbox.payhere.lk/pay/checkout"]')).toBeTruthy();
    document.querySelector('form[action="https://sandbox.payhere.lk/pay/checkout"]')?.remove();
    submit.mockRestore();
    fixture.destroy();
  });

  it('blocks legacy paid USD events instead of attempting an LKR payment', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    http.expectOne(`${API}/events/1`).flush({
      ...testEvent,
      ticketPrice: 25,
      ticketCurrency: 'USD',
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.isLegacyNonLkrPaidEvent).toBe(true);
    expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(true);
    fixture.componentInstance.onSubmit();
    expect(fixture.componentInstance.apiError).toContain('updated to LKR');
    http.expectNone(`${API}/payments/events/1/initiate`);
    fixture.destroy();
  });
});
