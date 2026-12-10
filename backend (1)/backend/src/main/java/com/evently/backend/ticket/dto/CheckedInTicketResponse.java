package com.evently.backend.ticket.dto;

import com.evently.backend.ticket.EventTicket;

import java.time.LocalDateTime;

public record CheckedInTicketResponse(
        Long ticketId,
        String attendeeName,
        LocalDateTime checkedInAt
) {
    public static CheckedInTicketResponse fromEntity(EventTicket ticket) {
        return new CheckedInTicketResponse(
                ticket.getId(),
                ticket.getRegistration().getAttendeeName(),
                ticket.getCheckedInAt()
        );
    }
}
