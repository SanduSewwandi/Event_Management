package com.evently.backend.ticket;

import com.evently.backend.ticket.dto.CheckInRequest;
import com.evently.backend.ticket.dto.CheckInResponse;
import com.evently.backend.ticket.dto.CheckedInTicketResponse;
import com.evently.backend.ticket.dto.EventTicketResponse;
import com.evently.backend.ticket.dto.TicketBackfillResponse;
import com.evently.backend.ticket.dto.CheckInSummaryResponse;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "http://localhost:4200")
public class EventTicketController {

    private final EventTicketService ticketService;
    private final AuthHelper authHelper;

    public EventTicketController(EventTicketService ticketService, AuthHelper authHelper) {
        this.ticketService = ticketService;
        this.authHelper = authHelper;
    }

    @GetMapping("/tickets/my-tickets")
    public List<EventTicketResponse> getMyTickets(HttpServletRequest request) {
        return ticketService.getMyTickets(authHelper.requireUser(request));
    }

    @GetMapping("/tickets/{ticketId}")
    public EventTicketResponse getMyTicket(
            @PathVariable Long ticketId,
            HttpServletRequest request) {
        return ticketService.getMyTicket(ticketId, authHelper.requireUser(request));
    }

    @PostMapping("/organizer/events/{eventId}/verify-ticket")
    public CheckInResponse verifyTicket(
            @PathVariable Long eventId,
            @Valid @RequestBody CheckInRequest checkInRequest,
            HttpServletRequest request) {
        User organizerOrAdmin = authHelper.requireOrganizerOrAdmin(request);
        return ticketService.verifyTicket(eventId, checkInRequest.token(), organizerOrAdmin);
    }

    @PostMapping("/organizer/events/{eventId}/check-in")
    public CheckInResponse checkIn(
            @PathVariable Long eventId,
            @Valid @RequestBody CheckInRequest checkInRequest,
            HttpServletRequest request) {
        User organizerOrAdmin = authHelper.requireOrganizerOrAdmin(request);
        return ticketService.checkIn(eventId, checkInRequest.token(), organizerOrAdmin);
    }

    @GetMapping("/organizer/events/{eventId}/check-ins")
    public List<CheckedInTicketResponse> getCheckIns(
            @PathVariable Long eventId,
            HttpServletRequest request) {
        return ticketService.getCheckIns(
                eventId,
                authHelper.requireOrganizerOrAdmin(request)
        );
    }

    @GetMapping("/organizer/events/{eventId}/check-in-summary")
    public CheckInSummaryResponse getCheckInSummary(
            @PathVariable Long eventId,
            HttpServletRequest request) {
        return ticketService.getCheckInSummary(
                eventId,
                authHelper.requireOrganizerOrAdmin(request)
        );
    }

    @PostMapping("/admin/tickets/backfill")
    public TicketBackfillResponse backfillTickets(HttpServletRequest request) {
        authHelper.requireAdmin(request);
        return ticketService.backfillConfirmedRegistrations();
    }
}
