import { Injectable } from '@angular/core';
import { EventItem } from '../models/event.model';

export interface RegistrationRecord {
  registrationId: string;
  event: EventItem;
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone?: string;
  ticketsCount: number;
  totalPrice: string;
  registrationDate: string;
}

@Injectable({
  providedIn: 'root',
})
export class Registration {
  private latestRegistration: RegistrationRecord | null = null;

  setLatestRegistration(record: RegistrationRecord): void {
    this.latestRegistration = record;
  }

  getLatestRegistration(): RegistrationRecord | null {
    return this.latestRegistration;
  }

  clearLatestRegistration(): void {
    this.latestRegistration = null;
  }
}
