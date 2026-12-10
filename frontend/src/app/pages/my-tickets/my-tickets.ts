import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import { EventTicket, EventTicketStatus } from '../../models/ticket.model';
import { TicketApiService } from '../../services/ticket-api.service';
import { QrCodeComponent } from '../../components/qr-code/qr-code';

@Component({
  selector: 'app-my-tickets',
  standalone: true,
  imports: [DatePipe, RouterLink, QrCodeComponent],
  template: `
    <main class="min-h-screen bg-slate-50/60 pb-20">
      <header class="border-b border-slate-200/80 bg-white">
        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <span class="mb-2 inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">Attendee Portal</span>
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">My Tickets</h1>
          <p class="mt-1 text-sm text-slate-500">Your digital passes and event check-in codes.</p>
        </div>
      </header>

      <section class="mx-auto max-w-7xl space-y-4 px-4 pt-8 sm:px-6 lg:px-8">
        @if (isLoading) {
          @for (item of [1, 2, 3]; track item) {
            <div class="animate-pulse rounded-2xl border border-slate-200 bg-white p-6">
              <div class="h-5 w-1/3 rounded bg-slate-100"></div>
              <div class="mt-3 h-4 w-1/2 rounded bg-slate-100"></div>
            </div>
          }
        } @else if (loadError) {
          <div class="rounded-3xl border border-rose-200 bg-rose-50 p-10 text-center">
            <h2 class="font-bold text-rose-900">Unable to load tickets</h2>
            <p class="mt-2 text-sm text-rose-700" role="alert">{{ loadError }}</p>
            <button type="button" (click)="loadTickets()" class="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white">Retry</button>
          </div>
        } @else if (tickets.length === 0) {
          <div class="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <h2 class="font-bold text-slate-800">No tickets yet</h2>
            <p class="mx-auto mt-2 max-w-sm text-sm text-slate-500">Confirmed bookings will appear here. Guest registrations become available after you claim them using the verified email flow.</p>
            <a routerLink="/" class="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">Explore Events</a>
          </div>
        } @else {
          @for (ticket of tickets; track ticket.id) {
            <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div class="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                <div class="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row">
                  @if (ticket.eventImageUrl) {
                    <img
                      [src]="ticket.eventImageUrl"
                      [alt]="ticket.eventTitle"
                      class="h-28 w-full shrink-0 rounded-xl object-cover sm:h-32 sm:w-32" />
                  } @else {
                    <div class="flex h-28 w-full shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-slate-100 text-xs font-bold text-indigo-600 sm:h-32 sm:w-32">
                      EVENTLY
                    </div>
                  }
                  <div class="min-w-0 flex-1 space-y-2.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="rounded-full px-2.5 py-1 text-[11px] font-bold"
                        [class]="ticket.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : ticket.status === 'CHECKED_IN' ? 'bg-indigo-100 text-indigo-800' : ticket.status === 'VOID' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'">
                        {{ formatStatus(ticket.status) }}
                      </span>
                      <span class="text-xs text-slate-500">Ticket #{{ ticket.id }}</span>
                    </div>
                    <h2 class="text-lg font-bold text-slate-900">{{ ticket.eventTitle }}</h2>
                    @if (ticket.attendeeName) {
                      <p class="text-sm font-medium text-slate-700">Attendee: {{ ticket.attendeeName }}</p>
                    }
                    <p class="text-sm text-slate-600">{{ ticket.eventDateTime | date:'medium' }}</p>
                    <p class="text-sm text-slate-600">{{ ticket.venue }}</p>
                    <p class="break-all font-mono text-xs text-slate-500">Ticket code: {{ ticket.ticketCode }}</p>
                    @if (ticket.checkedInAt) {
                      <p class="text-xs font-medium text-indigo-700">Checked in {{ ticket.checkedInAt | date:'medium' }}</p>
                    }
                    <div class="flex flex-wrap gap-2 pt-1">
                      <button type="button" (click)="toggleDetails(ticket.id)" class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        {{ expandedTicketId === ticket.id ? 'Hide ticket details' : 'Open ticket details' }}
                      </button>
                      <button type="button" (click)="downloadTicket(ticket)" class="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                        Download Ticket
                      </button>
                    </div>
                  </div>
                </div>
                @if (ticket.status === 'ACTIVE') {
                  <div class="w-full rounded-2xl border border-slate-100 bg-slate-50 p-4 text-center md:w-56">
                    <app-qr-code [value]="ticket.ticketCode" />
                    <p class="mt-2 text-[11px] text-slate-500">Show this code at event entry</p>
                  </div>
                }
              </div>
              @if (expandedTicketId === ticket.id) {
                <div class="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <p>Issued {{ ticket.issuedAt | date:'medium' }}</p>
                  <p class="mt-1">Status: {{ ticket.status }}</p>
                  <p class="mt-1 break-all font-mono">Code: {{ ticket.ticketCode }}</p>
                </div>
              }
            </article>
          }
        }
      </section>
    </main>
  `,
})
export class MyTicketsComponent implements OnInit {
  private readonly ticketApi = inject(TicketApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  tickets: EventTicket[] = [];
  isLoading = true;
  loadError = '';
  expandedTicketId: number | null = null;

  ngOnInit(): void {
    this.loadTickets();
  }

  loadTickets(): void {
    this.isLoading = true;
    this.loadError = '';
    this.ticketApi.getMyTickets().subscribe({
      next: (tickets) => {
        this.tickets = tickets;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.loadError = this.errorMessage(error);
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  toggleDetails(ticketId: number): void {
    this.expandedTicketId = this.expandedTicketId === ticketId ? null : ticketId;
  }

  formatStatus(status: EventTicketStatus): string {
    switch (status) {
      case 'ACTIVE':
        return 'VALID';
      case 'VOID':
        return 'CANCELLED';
      default:
        return status;
    }
  }

  async downloadTicket(ticket: EventTicket): Promise<void> {
    const qrDataUrl = await QRCode.toDataURL(ticket.ticketCode, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 240,
    });
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Evently Ticket #${ticket.id}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; padding: 32px; }
    .card { max-width: 540px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 28px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #e0e7ff; color: #3730a3; }
    .qr { text-align: center; margin-top: 20px; padding: 16px; background: #f8fafc; border-radius: 14px; }
    .code { font-family: monospace; font-size: 12px; color: #475569; word-break: break-all; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">${this.escapeHtml(this.formatStatus(ticket.status))} · Ticket #${ticket.id}</span>
    <h1>${this.escapeHtml(ticket.eventTitle)}</h1>
    ${ticket.attendeeName ? `<p><strong>Attendee:</strong> ${this.escapeHtml(ticket.attendeeName)}</p>` : ''}
    <p><strong>Date &amp; Time:</strong> ${this.escapeHtml(new Date(ticket.eventDateTime).toLocaleString())}</p>
    <p><strong>Venue:</strong> ${this.escapeHtml(ticket.venue)}</p>
    <div class="qr">
      <img src="${qrDataUrl}" alt="Ticket QR Code" width="220" height="220" />
      <p class="code">${this.escapeHtml(ticket.ticketCode)}</p>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `evently-ticket-${ticket.id}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private errorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
        return body.message;
      }
    }
    if (error instanceof Error && error.message) return error.message;
    return 'Please try again in a moment.';
  }
}
