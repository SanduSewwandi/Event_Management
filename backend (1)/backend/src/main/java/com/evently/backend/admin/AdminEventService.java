package com.evently.backend.admin;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminEventService {
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final AdminAuditService auditService;

    public AdminEventService(
            EventRepository eventRepository,
            RegistrationRepository registrationRepository,
            AdminAuditService auditService
    ) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Page<EventResponse> searchEvents(
            String search,
            EventStatus status,
            EventCategory category,
            Pageable pageable
    ) {
        Specification<Event> specification = (root, query, criteria) -> {
            var predicates = criteria.conjunction();
            if (status != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("status"), status));
            }
            if (category != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("category"), category));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + escapeLike(search.trim().toLowerCase(Locale.ROOT)) + "%";
                predicates = criteria.and(predicates, criteria.or(
                        criteria.like(criteria.lower(root.get("title")), pattern, '\\'),
                        criteria.like(criteria.lower(root.get("location")), pattern, '\\'),
                        criteria.like(criteria.lower(root.join("organizer", jakarta.persistence.criteria.JoinType.LEFT)
                                .get("fullName")), pattern, '\\')
                ));
            }
            return predicates;
        };
        Page<Event> events = eventRepository.findAll(specification, pageable);
        List<Long> eventIds = events.getContent().stream().map(Event::getId).toList();
        Map<Long, Long> registeredCounts = eventIds.isEmpty()
                ? Map.of()
                : registrationRepository.sumTicketsByEventIdsAndStatus(
                        eventIds, RegistrationStatus.CONFIRMED
                ).stream().collect(Collectors.toMap(
                        RegistrationRepository.EventTicketTotal::getEventId,
                        RegistrationRepository.EventTicketTotal::getRegisteredCount
                ));
        return events.map(event -> EventResponse.fromEntity(
                event, registeredCounts.getOrDefault(event.getId(), 0L)
        ));
    }

    @Transactional
    public EventResponse updateEventStatus(User admin, Long eventId, EventStatus status, String reason) {
        if (status != EventStatus.PUBLISHED && status != EventStatus.UNPUBLISHED) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Admin moderation can publish or unpublish an event."
            );
        }
        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A moderation reason is required.");
        }
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));
        EventStatus previousStatus = event.getStatus();
        event.setStatus(status);
        Event saved = eventRepository.save(event);
        auditService.record(
                admin,
                "EVENT_STATUS_CHANGED",
                "EVENT",
                eventId,
                "Event status changed from " + previousStatus + " to " + status,
                reason.trim()
        );
        long registeredCount = registrationRepository.sumTicketsByEventIdsAndStatus(
                        List.of(eventId), RegistrationStatus.CONFIRMED
                ).stream()
                .mapToLong(RegistrationRepository.EventTicketTotal::getRegisteredCount)
                .sum();
        return EventResponse.fromEntity(saved, registeredCount);
    }

    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
