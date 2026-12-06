package com.evently.backend.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateTicketLimitDto(
        @Min(1) @Max(50) int maxTicketsPerRegistration
) {}
