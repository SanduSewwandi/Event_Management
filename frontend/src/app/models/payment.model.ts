export type PaymentStatus =
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'CHARGEDBACK'
  | 'EXPIRED'
  | 'REVIEW_REQUIRED';

export interface PaymentInitiationRequest {
  attendeeName: string;
  attendeeEmail: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  ticketCount: number;
}

export interface PaymentInitiationResponse {
  paymentId: string;
  registrationId: number;
  checkoutUrl: string;
  checkoutFields: Record<string, string>;
}

export interface PaymentStatusResponse {
  paymentId: string;
  registrationId: number;
  eventId: number;
  eventTitle: string;
  amount: number;
  currency: 'LKR';
  status: PaymentStatus;
  registrationStatus: string;
  statusMessage: string | null;
  createdAt: string;
  verifiedAt: string | null;
  retryAllowed: boolean;
}
