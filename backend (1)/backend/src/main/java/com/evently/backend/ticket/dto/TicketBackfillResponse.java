package com.evently.backend.ticket.dto;

public record TicketBackfillResponse(
        int registrationsProcessed,
        int ticketsIssued
) {
}
