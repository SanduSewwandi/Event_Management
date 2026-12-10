export type EventTicketStatus = 'ACTIVE' | 'CHECKED_IN' | 'VOID' | 'EXPIRED';

export interface EventTicket {
  id: number;
  eventId: number;
  eventTitle: string;
  eventDateTime: string;
  venue: string;
  ticketCode: string;
  status: EventTicketStatus;
  issuedAt: string;
  checkedInAt: string | null;
  eventImageUrl?: string | null;
  attendeeName?: string | null;
}

export interface CheckInResult {
  ticketId: number;
  eventTitle: string;
  attendeeName: string | null;
  status: EventTicketStatus;
  accepted: boolean;
  message: string;
  checkedInAt: string | null;
}

export interface CheckedInTicket {
  ticketId: number;
  attendeeName: string;
  checkedInAt: string;
}

export interface CheckInSummary {
  totalTickets: number;
  checkedInCount: number;
  remainingCount: number;
}
