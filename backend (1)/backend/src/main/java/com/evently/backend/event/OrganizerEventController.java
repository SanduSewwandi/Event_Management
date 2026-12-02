package com.evently.backend.event;

import com.evently.backend.event.dto.EventRequest;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.event.dto.OrganizerDashboardStatsDto;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/organizer")
@CrossOrigin(origins = "http://localhost:4200")
public class OrganizerEventController {

    private final EventService eventService;
    private final AuthHelper authHelper;

    public OrganizerEventController(EventService eventService, AuthHelper authHelper) {
        this.eventService = eventService;
        this.authHelper = authHelper;
    }

    @GetMapping("/stats")
    public OrganizerDashboardStatsDto getStats(HttpServletRequest request) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.getOrganizerStats(organizer);
    }

    @GetMapping("/events")
    public List<EventResponse> getMyEvents(
            HttpServletRequest request,
            @RequestParam(required = false) EventStatus status
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.getOrganizerEvents(organizer, status);
    }

    @GetMapping("/events/{id}")
    public EventResponse getMyEventById(
            HttpServletRequest request,
            @PathVariable Long id
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.getOrganizerEventById(organizer, id);
    }

    @PostMapping("/events")
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse createEvent(
            HttpServletRequest request,
            @Valid @RequestBody EventRequest eventRequest
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.createEvent(organizer, eventRequest);
    }

    @PutMapping("/events/{id}")
    public EventResponse updateEvent(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody EventRequest eventRequest
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.updateOrganizerEvent(organizer, id, eventRequest);
    }

    @PatchMapping("/events/{id}/publish")
    public EventResponse publishEvent(
            HttpServletRequest request,
            @PathVariable Long id
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.publishOrganizerEvent(organizer, id);
    }

    @PatchMapping("/events/{id}/unpublish")
    public EventResponse unpublishEvent(
            HttpServletRequest request,
            @PathVariable Long id
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.unpublishOrganizerEvent(organizer, id);
    }

    @DeleteMapping("/events/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDraftEvent(
            HttpServletRequest request,
            @PathVariable Long id
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        eventService.deleteOrganizerDraftEvent(organizer, id);
    }

    @GetMapping("/events/{id}/registrations")
    public List<RegistrationResponse> getEventRegistrations(
            HttpServletRequest request,
            @PathVariable Long id
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        List<Registration> list = eventService.getOrganizerEventRegistrations(organizer, id);
        return list.stream()
                .map(RegistrationResponse::fromEntity)
                .toList();
    }
}
