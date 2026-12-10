import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authInterceptor } from '../../services/auth.interceptor';
import { MyTicketsComponent } from './my-tickets';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,test-qr'),
  },
}));

const TICKETS_URL = 'http://localhost:8084/api/tickets/my-tickets';
const ticket = {
  id: 501,
  eventId: 20,
  eventTitle: 'Cloud Summit',
  eventDateTime: '2026-12-10T09:00:00',
  venue: 'Main Hall',
  ticketCode: 'secure-opaque-ticket-code',
  status: 'ACTIVE' as const,
  issuedAt: '2026-12-01T10:00:00',
  checkedInAt: null,
  eventImageUrl: 'https://example.test/poster.jpg',
  attendeeName: 'Ticket Owner',
};

describe('MyTicketsComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem('evently_session', JSON.stringify({
      id: 9,
      fullName: 'Ticket Owner',
      email: 'owner@example.test',
      role: 'USER',
      token: 'user-token',
      message: '',
    }));
    await TestBed.configureTestingModule({
      imports: [MyTicketsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem('evently_session');
  });

  it('loads owner tickets with the existing session interceptor and renders ticket and QR', async () => {
    const fixture = TestBed.createComponent(MyTicketsComponent);
    fixture.detectChanges();
    const request = http.expectOne(TICKETS_URL);
    expect(request.request.headers.get('Authorization')).toBe('Bearer user-token');
    request.flush([ticket]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cloud Summit');
    expect(fixture.nativeElement.textContent).toContain('Main Hall');
    expect(fixture.nativeElement.textContent).toContain('Ticket Owner');
    expect(fixture.nativeElement.textContent).toContain('VALID');
    expect(fixture.nativeElement.textContent).toContain('Download Ticket');
    expect(fixture.nativeElement.textContent).toContain('secure-opaque-ticket-code');
    const images = Array.from(fixture.nativeElement.querySelectorAll('img') as NodeListOf<HTMLImageElement>);
    expect(images.some((img) => img.getAttribute('src') === 'data:image/png;base64,test-qr')).toBe(true);
  });

  it('renders the empty state when the authenticated account has no tickets', () => {
    const fixture = TestBed.createComponent(MyTicketsComponent);
    fixture.detectChanges();
    http.expectOne(TICKETS_URL).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No tickets yet');
  });

  it('shows a useful error and retries the ticket request', () => {
    const fixture = TestBed.createComponent(MyTicketsComponent);
    fixture.detectChanges();
    http.expectOne(TICKETS_URL).flush(
      { message: 'Ticket service unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ticket service unavailable.');
    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retry.click();
    http.expectOne(TICKETS_URL).flush([ticket]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cloud Summit');
  });
});
