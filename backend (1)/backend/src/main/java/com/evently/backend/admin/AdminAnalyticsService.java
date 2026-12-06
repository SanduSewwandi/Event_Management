package com.evently.backend.admin;

import com.evently.backend.event.EventRepository;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class AdminAnalyticsService {
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;

    public AdminAnalyticsService(
            UserRepository userRepository,
            EventRepository eventRepository,
            RegistrationRepository registrationRepository
    ) {
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
    }

    @Transactional(readOnly = true)
    public AdminAnalyticsDto report(LocalDate from, LocalDate to) {
        DateRange range = normalizeAndValidate(from, to);
        LocalDateTime start = range.from().atStartOfDay();
        LocalDateTime end = range.to().plusDays(1).atStartOfDay();
        return new AdminAnalyticsDto(
                range.from(),
                range.to(),
                dailyMetrics(userRepository.countUsersCreatedByDay(start, end)),
                dailyMetrics(eventRepository.countEventsCreatedByDay(start, end)),
                dailyMetrics(registrationRepository.countRegistrationsByDay(start, end)),
                registrationRepository.findPopularEvents(start, end).stream()
                        .map(row -> new AdminAnalyticsDto.PopularEvent(
                                row.getEventId(),
                                row.getEventTitle(),
                                row.getRegistrationCount(),
                                row.getTicketCount()
                        )).toList(),
                registrationRepository.findOrganizerActivity(start, end).stream()
                        .map(row -> new AdminAnalyticsDto.OrganizerActivity(
                                row.getOrganizerId(),
                                row.getOrganizerName(),
                                row.getEventCount(),
                                row.getRegistrationCount()
                        )).toList()
        );
    }

    @Transactional(readOnly = true)
    public String exportCsv(LocalDate from, LocalDate to) {
        AdminAnalyticsDto report = report(from, to);
        StringBuilder csv = new StringBuilder("section,day,name,count,registrations,tickets\n");
        appendDaily(csv, "user_growth", report.userGrowth());
        appendDaily(csv, "event_creation", report.eventCreation());
        appendDaily(csv, "registration_trend", report.registrationTrend());
        report.popularEvents().forEach(item -> csv.append("popular_event,,")
                .append(escape(item.eventTitle())).append(',')
                .append(item.tickets()).append(',')
                .append(item.registrations()).append(',')
                .append(item.tickets()).append('\n'));
        report.organizerActivity().forEach(item -> csv.append("organizer_activity,,")
                .append(escape(item.organizerName())).append(',')
                .append(item.events()).append(',')
                .append(item.registrations()).append(",\n"));
        return csv.toString();
    }

    private DateRange normalizeAndValidate(LocalDate from, LocalDate to) {
        LocalDate end = to == null ? LocalDate.now() : to;
        LocalDate start = from == null ? end.minusDays(29) : from;
        if (start.isAfter(end) || start.plusDays(366).isBefore(end)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Analytics date range must be ordered and no longer than 367 days."
            );
        }
        return new DateRange(start, end);
    }

    private List<AdminAnalyticsDto.DailyMetric> dailyMetrics(List<AdminDailyCountProjection> rows) {
        return rows.stream()
                .map(row -> new AdminAnalyticsDto.DailyMetric(row.getDay(), row.getCount()))
                .toList();
    }

    private void appendDaily(StringBuilder csv, String section, List<AdminAnalyticsDto.DailyMetric> metrics) {
        metrics.forEach(metric -> csv.append(section).append(',')
                .append(metric.day()).append(",,")
                .append(metric.count()).append(",,\n"));
    }

    private String escape(String value) {
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private record DateRange(LocalDate from, LocalDate to) {}
}
