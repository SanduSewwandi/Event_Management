package com.evently.backend.ticket.dto;

import com.evently.backend.event.Event;
import com.evently.backend.ticket.EventTicket;
import com.evently.backend.ticket.EventTicketStatus;

import java.time.LocalDateTime;

public record EventTicketResponse(
        Long id,
        Long eventId,
        String eventTitle,
        LocalDateTime eventDateTime,
        String venue,
        String ticketCode,
        EventTicketStatus status,
        LocalDateTime issuedAt,
        LocalDateTime checkedInAt,
        String eventImageUrl,
        String attendeeName
) {
    public static EventTicketResponse fromEntity(EventTicket ticket, String token) {
        Event event = ticket.getEvent();
        String attendeeName = ticket.getRegistration() != null
                ? ticket.getRegistration().getAttendeeName()
                : null;
        return new EventTicketResponse(
                ticket.getId(),
                event.getId(),
                event.getTitle(),
                event.getStartDateTime(),
                event.getLocation(),
                token,
                ticket.getStatus(),
                ticket.getIssuedAt(),
                ticket.getCheckedInAt(),
                event.getPosterUrl(),
                attendeeName
        );
    }
}
