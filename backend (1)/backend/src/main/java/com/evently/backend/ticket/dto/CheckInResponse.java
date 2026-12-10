package com.evently.backend.ticket.dto;

import com.evently.backend.ticket.EventTicketStatus;

import java.time.LocalDateTime;

public record CheckInResponse(
        Long ticketId,
        String eventTitle,
        String attendeeName,
        EventTicketStatus status,
        boolean accepted,
        String message,
        LocalDateTime checkedInAt
) {
}
