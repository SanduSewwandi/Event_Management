package com.evently.backend.event.dto;

import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.math.BigDecimal;

public record EventRequest(
        @NotBlank(message = "Event title is required")
        @Size(max = 150, message = "Event title cannot exceed 150 characters")
        String title,

        @NotBlank(message = "Event description is required")
        @Size(max = 3000, message = "Event description cannot exceed 3000 characters")
        String description,

        @NotNull(message = "Start date and time is required")
        LocalDateTime startDateTime,

        LocalDateTime endDateTime,

        @NotBlank(message = "Location / venue is required")
        @Size(max = 250, message = "Location cannot exceed 250 characters")
        String location,

        EventType eventType,

        @Size(max = 500, message = "Meeting link cannot exceed 500 characters")
        String onlineMeetingLink,

        @Size(max = 1000, message = "Poster URL cannot exceed 1000 characters")
        String posterUrl,

        @DecimalMin(value = "0.00", message = "Ticket price cannot be negative")
        @Digits(integer = 8, fraction = 2, message = "Ticket price can have up to 2 decimal places")
        BigDecimal ticketPrice,

        @NotNull(message = "Event category is required")
        EventCategory category,

        @NotNull(message = "Capacity is required")
        @Min(value = 1, message = "Capacity must be at least 1")
        Integer capacity,

        EventStatus status,

        @Size(min = 3, max = 3, message = "Ticket currency must be a three-letter currency code")
        String ticketCurrency
) {
    public EventRequest(
            String title,
            String description,
            LocalDateTime startDateTime,
            LocalDateTime endDateTime,
            String location,
            EventType eventType,
            String onlineMeetingLink,
            String posterUrl,
            BigDecimal ticketPrice,
            EventCategory category,
            Integer capacity,
            EventStatus status
    ) {
        this(title, description, startDateTime, endDateTime, location, eventType,
                onlineMeetingLink, posterUrl, ticketPrice, category, capacity, status, null);
    }
}