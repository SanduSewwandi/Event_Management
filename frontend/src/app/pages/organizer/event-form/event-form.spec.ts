import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventFormComponent } from './event-form';

const API = 'http://localhost:8084/api';

describe('Organizer EventForm pricing', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventFormComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function makeFixture(): EventFormComponent {
    const fixture = TestBed.createComponent(EventFormComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/platform-info`).flush({
      maxTicketsPerRegistration: 5,
      categories: ['TECHNOLOGY'],
    });
    fixture.detectChanges();
    fixture.componentInstance.title = 'Paid API Event';
    fixture.componentInstance.description = 'Event with a configured ticket price.';
    fixture.componentInstance.location = 'Event venue';
    fixture.componentInstance.startDate = '2026-12-10';
    fixture.componentInstance.startTime = '10:00';
    fixture.componentInstance.capacity = 25;
    return fixture.componentInstance;
  }

  it('sends the organizer-entered LKR price and currency to the existing event API', () => {
    const component = makeFixture();
    component.ticketPrice = 19.95;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.submitForm('PUBLISHED');

    const request = http.expectOne(`${API}/organizer/events`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.ticketPrice).toBe(19.95);
    expect(request.request.body.ticketCurrency).toBe('LKR');
    request.flush({ id: 5 });
    expect(navigate).toHaveBeenCalledWith(['/organizer/events']);
  });

  it('rejects negative prices before sending a request', () => {
    const component = makeFixture();
    component.ticketPrice = -1;

    component.submitForm('DRAFT');

    expect(component.errorMessage).toContain('Ticket price must be zero or a positive amount');
    http.expectNone(`${API}/organizer/events`);
  });

  it('prevents duplicate submissions and does not send an owner ID', () => {
    const component = makeFixture();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.submitForm('DRAFT');
    component.submitForm('DRAFT');

    const request = http.expectOne(`${API}/organizer/events`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).not.toHaveProperty('organizerId');
    http.expectNone(`${API}/organizer/events`);
    request.flush({ id: 6 });
  });
});
