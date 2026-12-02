package com.evently.backend.event.dto;

import java.util.List;

public record OrganizerDashboardStatsDto(
        long totalEvents,
        long publishedEvents,
        long draftEvents,
        long totalRegistrations,
        List<EventResponse> recentEvents
) {}
