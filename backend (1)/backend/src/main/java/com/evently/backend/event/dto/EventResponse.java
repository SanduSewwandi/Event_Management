package com.evently.backend.event.dto;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record EventResponse(
        Long id,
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
        EventStatus status,
        Long organizerId,
        String organizerName,
        long registeredCount,
        long availableSeats,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        String ticketCurrency
) {
    public static EventResponse fromEntity(Event event, long registeredCount) {
        int cap = event.getCapacity() != null ? event.getCapacity() : 0;
        long available = Math.max(0, cap - registeredCount);

        return new EventResponse(
                event.getId(),
                event.getTitle(),
                event.getDescription(),
                event.getStartDateTime(),
                event.getEndDateTime(),
                event.getLocation(),
                event.getEventType(),
                event.getOnlineMeetingLink(),
                event.getPosterUrl(),
                event.getTicketPrice(),
                event.getCategory(),
                event.getCapacity(),
                event.getStatus(),
                event.getOrganizer() != null ? event.getOrganizer().getId() : null,
                event.getOrganizer() != null ? event.getOrganizer().getFullName() : "Evently Organizer",
                registeredCount,
                available,
                event.getCreatedAt(),
                event.getUpdatedAt(),
                event.getTicketCurrency() == null ? "USD" : event.getTicketCurrency()
        );
    }
}
