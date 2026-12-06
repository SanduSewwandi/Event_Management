package com.evently.backend.admin;

import java.time.LocalDate;
import java.util.List;

public record AdminAnalyticsDto(
        LocalDate from,
        LocalDate to,
        List<DailyMetric> userGrowth,
        List<DailyMetric> eventCreation,
        List<DailyMetric> registrationTrend,
        List<PopularEvent> popularEvents,
        List<OrganizerActivity> organizerActivity
) {
    public record DailyMetric(LocalDate day, long count) {}
    public record PopularEvent(Long eventId, String eventTitle, long registrations, long tickets) {}
    public record OrganizerActivity(Long organizerId, String organizerName, long events, long registrations) {}
}
