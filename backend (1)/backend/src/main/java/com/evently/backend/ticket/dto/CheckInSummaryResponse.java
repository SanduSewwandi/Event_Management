package com.evently.backend.ticket.dto;

public record CheckInSummaryResponse(
        long totalTickets,
        long checkedInCount,
        long remainingCount
) {
}
