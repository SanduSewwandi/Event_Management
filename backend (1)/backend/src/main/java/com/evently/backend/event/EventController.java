package com.evently.backend.event;

import com.evently.backend.event.dto.EventRequest;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/events")
@CrossOrigin(origins = "http://localhost:4200")
public class EventController {

    private final EventService eventService;
    private final AuthHelper authHelper;

    public EventController(EventService eventService, AuthHelper authHelper) {
        this.eventService = eventService;
        this.authHelper = authHelper;
    }

    @GetMapping
    public List<EventResponse> getEvents(
            @RequestParam(required = false) EventCategory category
    ) {
        return eventService.getAllPublished(category);
    }

    @GetMapping("/{id}")
    public EventResponse getEvent(
            @PathVariable Long id,
            HttpServletRequest request
    ) {
        User currentUser = authHelper.getUserIfPresent(request).orElse(null);
        return eventService.getById(id, currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse createEvent(
            HttpServletRequest request,
            @Valid @RequestBody EventRequest eventRequest
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.createEvent(organizer, eventRequest);
    }

    @PutMapping("/{id}")
    public EventResponse updateEvent(
            @PathVariable Long id,
            HttpServletRequest request,
            @Valid @RequestBody EventRequest eventRequest
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        return eventService.updateOrganizerEvent(organizer, id, eventRequest);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEvent(
            @PathVariable Long id,
            HttpServletRequest request
    ) {
        User organizer = authHelper.requireOrganizerOrAdmin(request);
        eventService.deleteOrganizerDraftEvent(organizer, id);
    }
}