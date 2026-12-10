package com.evently.backend.event;

import com.evently.backend.admin.PlatformSettingsService;
import com.evently.backend.event.dto.EventRequest;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.event.dto.OrganizerDashboardStatsDto;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.ticket.EventTicketRepository;
import com.evently.backend.payment.PaymentAttemptRepository;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final PlatformSettingsService platformSettingsService;
    private final EventTicketRepository ticketRepository;
    private final PaymentAttemptRepository paymentRepository;

    public EventService(EventRepository eventRepository,
                        RegistrationRepository registrationRepository,
                        PlatformSettingsService platformSettingsService,
                        EventTicketRepository ticketRepository,
                        PaymentAttemptRepository paymentRepository) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.platformSettingsService = platformSettingsService;
        this.ticketRepository = ticketRepository;
        this.paymentRepository = paymentRepository;
    }

    // ── Public Event Discovery ──────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<EventResponse> getAllPublished(EventCategory category) {
        var enabledCategories = platformSettingsService.getEnabledCategories();
        if (category != null && !enabledCategories.contains(category)) {
            return List.of();
        }
        List<Event> events = (category == null)
                ? eventRepository.findByStatusOrderByStartDateTimeAsc(EventStatus.PUBLISHED)
                : eventRepository.findByCategoryAndStatusOrderByStartDateTimeAsc(category, EventStatus.PUBLISHED);
        if (category == null) {
            events = events.stream()
                    .filter(event -> enabledCategories.contains(event.getCategory()))
                    .toList();
        }

        if (events.isEmpty()) {
            return List.of();
        }

        List<Long> eventIds = events.stream()
                .map(Event::getId)
                .toList();
        Map<Long, Long> registeredCounts = registrationRepository
                .sumActiveSeatsByEventIds(eventIds, java.time.LocalDateTime.now())
                .stream()
                .collect(Collectors.toMap(
                        RegistrationRepository.EventTicketTotal::getEventId,
                        RegistrationRepository.EventTicketTotal::getRegisteredCount
                ));

        return events.stream()
                .map(event -> EventResponse.fromEntity(
                        event,
                        registeredCounts.getOrDefault(event.getId(), 0L)
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public EventResponse getById(Long id, User currentUserIfPresent) {
        Event event = findEvent(id);

        if (event.getStatus() == EventStatus.PUBLISHED) {
            return toResponse(event);
        }

        // Draft or unpublished events are only visible to the owner organizer or an administrator
        if (currentUserIfPresent != null) {
            boolean isOwner = event.getOrganizer() != null && event.getOrganizer().getId().equals(currentUserIfPresent.getId());
            boolean isAdmin = UserRole.ADMIN.equalsIgnoreCase(currentUserIfPresent.getRole());
            if (isOwner || isAdmin) {
                return toResponse(event);
            }
        }

        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found");
    }

    // ── Organizer Operations ────────────────────────────────────────────────

    @Transactional
    public EventResponse createEvent(User organizer, EventRequest request) {
        validateEventRequest(request, true);

        Event event = new Event();
        populateEventData(event, request);
        event.setTicketCurrency(request.ticketCurrency() == null ? "LKR" : request.ticketCurrency());
        event.setOrganizer(organizer);

        EventStatus initialStatus = request.status() != null ? request.status() : EventStatus.DRAFT;
        event.setStatus(initialStatus);

        Event saved = eventRepository.save(event);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<EventResponse> getOrganizerEvents(User organizer, EventStatus status) {
        List<Event> events = (status != null)
                ? eventRepository.findByOrganizerIdAndStatusOrderByStartDateTimeDesc(organizer.getId(), status)
                : eventRepository.findByOrganizerIdOrderByStartDateTimeDesc(organizer.getId());

        return events.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EventResponse getOrganizerEventById(User organizer, Long eventId) {
        Event event = findAndVerifyOwnership(organizer, eventId);
        return toResponse(event);
    }

    @Transactional
    public EventResponse updateOrganizerEvent(User organizer, Long eventId, EventRequest request) {
        Event event = findAndVerifyOwnership(organizer, eventId);
        validateEventRequest(request, request.category() != event.getCategory());

        populateEventData(event, request);
        if (request.status() != null) {
            event.setStatus(request.status());
        }

        Event saved = eventRepository.save(event);
        return toResponse(saved);
    }

    @Transactional
    public EventResponse publishOrganizerEvent(User organizer, Long eventId) {
        Event event = findAndVerifyOwnership(organizer, eventId);
        event.setStatus(EventStatus.PUBLISHED);
        Event saved = eventRepository.save(event);
        return toResponse(saved);
    }

    @Transactional
    public EventResponse unpublishOrganizerEvent(User organizer, Long eventId) {
        Event event = findAndVerifyOwnership(organizer, eventId);
        event.setStatus(EventStatus.UNPUBLISHED);
        Event saved = eventRepository.save(event);
        return toResponse(saved);
    }

    @Transactional
    public void deleteOrganizerDraftEvent(User organizer, Long eventId) {
        Event event = findAndVerifyOwnership(organizer, eventId);
        if (event.getStatus() != EventStatus.DRAFT) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only draft events can be deleted. Please unpublish or contact support for live events."
            );
        }
        if (paymentRepository.countByEventId(eventId) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Events with payment history cannot be deleted."
            );
        }
        ticketRepository.deleteByEvent_Id(eventId);
        registrationRepository.deleteByEventId(eventId);
        eventRepository.delete(event);
    }

    @Transactional(readOnly = true)
    public List<Registration> getOrganizerEventRegistrations(User organizer, Long eventId) {
        findAndVerifyOwnership(organizer, eventId);
        return registrationRepository.findByEventIdOrderByRegisteredAtDesc(eventId);
    }

    @Transactional(readOnly = true)
    public OrganizerDashboardStatsDto getOrganizerStats(User organizer) {
        Long orgId = organizer.getId();
        long totalEvents = eventRepository.countByOrganizerId(orgId);
        long publishedEvents = eventRepository.countByOrganizerIdAndStatus(orgId, EventStatus.PUBLISHED);
        long draftEvents = eventRepository.countByOrganizerIdAndStatus(orgId, EventStatus.DRAFT);
        long totalRegistrations = registrationRepository.countConfirmedByOrganizerId(orgId);

        List<EventResponse> recentEvents = eventRepository
                .findByOrganizerIdOrderByStartDateTimeDesc(orgId)
                .stream()
                .limit(5)
                .map(this::toResponse)
                .toList();

        return new OrganizerDashboardStatsDto(
                totalEvents,
                publishedEvents,
                draftEvents,
                totalRegistrations,
                recentEvents
        );
    }

    // ── Helper methods ──────────────────────────────────────────────────────

    public Event findAndVerifyOwnership(User user, Long eventId) {
        Event event = findEvent(eventId);
        boolean isOwner = event.getOrganizer() != null && event.getOrganizer().getId().equals(user.getId());
        boolean isAdmin = UserRole.ADMIN.equalsIgnoreCase(user.getRole());

        if (!isOwner && !isAdmin) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. You do not have permission to manage this event."
            );
        }
        return event;
    }

    public Event findEvent(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Event not found"
                ));
    }

    private void validateEventRequest(EventRequest request, boolean validateCategoryAvailability) {
        if (validateCategoryAvailability
                && !platformSettingsService.getEnabledCategories().contains(request.category())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This event category is currently disabled.");
        }
        if (request.endDateTime() != null && !request.endDateTime().isAfter(request.startDateTime())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Event end date and time must be after the start date and time."
            );
        }
        if (request.ticketCurrency() != null
                && !"LKR".equalsIgnoreCase(request.ticketCurrency())
                && !"USD".equalsIgnoreCase(request.ticketCurrency())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only LKR and legacy USD event prices are supported.");
        }
        if (request.ticketPrice() != null && request.ticketPrice().signum() > 0
                && request.ticketCurrency() != null
                && request.ticketCurrency().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Paid events must specify a ticket currency.");
        }
    }

    private void populateEventData(Event event, EventRequest request) {
        event.setTitle(request.title().trim());
        event.setDescription(request.description().trim());
        event.setStartDateTime(request.startDateTime());
        event.setEndDateTime(request.endDateTime());
        event.setLocation(request.location().trim());
        event.setCategory(request.category());
        event.setCapacity(request.capacity());
        event.setEventType(request.eventType() != null ? request.eventType() : EventType.PHYSICAL);
        event.setOnlineMeetingLink(request.onlineMeetingLink() != null ? request.onlineMeetingLink().trim() : null);
        event.setPosterUrl(request.posterUrl() != null ? request.posterUrl().trim() : null);
        event.setTicketPrice(request.ticketPrice());
        if (request.ticketCurrency() != null) {
            event.setTicketCurrency(request.ticketCurrency().toUpperCase(java.util.Locale.ROOT));
        }
    }

    public EventResponse toResponse(Event event) {
        long regCount = registrationRepository.sumActiveSeatsByEventId(event.getId(), java.time.LocalDateTime.now());
        return EventResponse.fromEntity(event, regCount);
    }
}