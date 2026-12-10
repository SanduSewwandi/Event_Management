package com.evently.backend;

import com.evently.backend.event.*;
import com.evently.backend.event.dto.EventRequest;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.registration.RegistrationService;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.user.*;
import com.evently.backend.user.dto.CreateOrganizerRequestDto;
import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = "evently.ticket.encryption-key=MDEyMzQ1Njc4OUFCQ0RFRjAxMjM0NTY3ODlBQkNERUY=")
@Transactional
class RoleAndOrganizerTests {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private EventService eventService;

    @Autowired
    private OrganizerRequestService organizerRequestService;

    @Autowired
    private RegistrationService registrationService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User regularUser;
    private User organizerUser;
    private User anotherOrganizer;
    private User adminUser;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        regularUser = userRepository.save(new User(
                "Attendee " + suffix,
                "attendee_" + suffix + "@evently.com",
                passwordEncoder.encode("Secret123!"),
                UserRole.USER
        ));

        organizerUser = userRepository.save(new User(
                "Organizer " + suffix,
                "organizer_" + suffix + "@evently.com",
                passwordEncoder.encode("Secret123!"),
                UserRole.ORGANIZER
        ));

        anotherOrganizer = userRepository.save(new User(
                "Other Org " + suffix,
                "other_" + suffix + "@evently.com",
                passwordEncoder.encode("Secret123!"),
                UserRole.ORGANIZER
        ));

        adminUser = userRepository.save(new User(
                "Admin " + suffix,
                "admin_" + suffix + "@evently.com",
                passwordEncoder.encode("Secret123!"),
                UserRole.ADMIN
        ));
    }

    @Test
    void testOrganizerAccessRequestWorkflow() {
        // 1. Regular user submits request
        CreateOrganizerRequestDto requestDto = new CreateOrganizerRequestDto(
                "Tech Innovators Club",
                "We host technical developer conferences"
        );
        OrganizerRequestResponseDto submitted = organizerRequestService.submitRequest(regularUser, requestDto);
        assertNotNull(submitted.id());
        assertEquals(OrganizerRequestStatus.PENDING, submitted.status());
        assertEquals("Tech Innovators Club", submitted.organizationName());

        // 2. Prevent duplicate pending request
        assertThrows(ResponseStatusException.class, () ->
                organizerRequestService.submitRequest(regularUser, requestDto)
        );

        // 3. Admin approves request
        OrganizerRequestResponseDto approved = organizerRequestService.approveRequest(submitted.id(), null);
        assertEquals(OrganizerRequestStatus.APPROVED, approved.status());

        // 4. User role is now ORGANIZER
        User updated = userRepository.findById(regularUser.getId()).orElseThrow();
        assertEquals(UserRole.ORGANIZER, updated.getRole());
    }

    @Test
    void testDraftEventsNotVisibleInPublicListings() {
        LocalDateTime start = LocalDateTime.now().plusDays(7);
        LocalDateTime end = start.plusHours(3);

        EventRequest draftRequest = new EventRequest(
                "Private Draft Summit",
                "Internal planning draft",
                start,
                end,
                "Room A",
                EventType.PHYSICAL,
                null,
                null,
                null,
                EventCategory.TECHNOLOGY,
                50,
                EventStatus.DRAFT
        );

        EventResponse createdDraft = eventService.createEvent(organizerUser, draftRequest);
        assertEquals(EventStatus.DRAFT, createdDraft.status());

        // Public listing must NOT include the draft event
        List<EventResponse> publicEvents = eventService.getAllPublished(null);
        boolean containsDraft = publicEvents.stream().anyMatch(e -> e.id().equals(createdDraft.id()));
        assertFalse(containsDraft, "Draft event must not appear in public listings");

        // Public getById must reject for anonymous/regular user
        assertThrows(ResponseStatusException.class, () ->
                eventService.getById(createdDraft.id(), regularUser)
        );

        // Owner organizer CAN see it
        EventResponse ownerView = eventService.getById(createdDraft.id(), organizerUser);
        assertNotNull(ownerView);
        assertEquals("Private Draft Summit", ownerView.title());
    }

    @Test
    void testPublishedEventListingUsesGroupedConfirmedTicketTotals() {
        Event first = createPublishedTechnologyEvent("Batched totals first");
        Event second = createPublishedTechnologyEvent("Batched totals second");

        registrationRepository.save(createRegistration(
                first, "first-a-" + UUID.randomUUID() + "@evently.com", 2, RegistrationStatus.CONFIRMED
        ));
        registrationRepository.save(createRegistration(
                first, "first-b-" + UUID.randomUUID() + "@evently.com", 3, RegistrationStatus.CONFIRMED
        ));
        registrationRepository.save(createRegistration(
                first, "first-cancelled-" + UUID.randomUUID() + "@evently.com", 7, RegistrationStatus.CANCELLED
        ));

        List<EventResponse> publishedEvents = eventService.getAllPublished(EventCategory.TECHNOLOGY);

        EventResponse firstResponse = publishedEvents.stream()
                .filter(event -> event.id().equals(first.getId()))
                .findFirst()
                .orElseThrow();
        EventResponse secondResponse = publishedEvents.stream()
                .filter(event -> event.id().equals(second.getId()))
                .findFirst()
                .orElseThrow();

        assertEquals(5, firstResponse.registeredCount());
        assertEquals(45, firstResponse.availableSeats());
        assertEquals(0, secondResponse.registeredCount());
        assertEquals(50, secondResponse.availableSeats());
    }

    @Test
    void testOrganizerPublishUnpublishAndDeleteDraft() {
        LocalDateTime start = LocalDateTime.now().plusDays(10);
        LocalDateTime end = start.plusHours(4);

        EventRequest request = new EventRequest(
                "Music Fest 2026",
                "Great music festival",
                start,
                end,
                "Main Stage",
                EventType.PHYSICAL,
                null,
                null,
                null,
                EventCategory.MUSIC,
                100,
                EventStatus.DRAFT
        );

        EventResponse created = eventService.createEvent(organizerUser, request);
        assertEquals(EventStatus.DRAFT, created.status());

        // Publish
        EventResponse published = eventService.publishOrganizerEvent(organizerUser, created.id());
        assertEquals(EventStatus.PUBLISHED, published.status());

        // Published event can be registered
        RegistrationResponse reg = registrationService.register(
                published.id(),
                new RegistrationRequest(regularUser.getFullName(), regularUser.getEmail())
        );
        assertNotNull(reg.id());

        // Unpublish
        EventResponse unpublished = eventService.unpublishOrganizerEvent(organizerUser, created.id());
        assertEquals(EventStatus.UNPUBLISHED, unpublished.status());

        // Attempting to delete published/unpublished event should fail
        assertThrows(ResponseStatusException.class, () ->
                eventService.deleteOrganizerDraftEvent(organizerUser, created.id())
        );

        // Cannot be edited by another organizer
        assertThrows(ResponseStatusException.class, () ->
                eventService.updateOrganizerEvent(anotherOrganizer, created.id(), request)
        );
    }

    private Event createPublishedTechnologyEvent(String title) {
        Event event = new Event();
        event.setTitle(title);
        event.setDescription("Integration test event for grouped ticket totals");
        event.setStartDateTime(LocalDateTime.now().plusDays(30));
        event.setEndDateTime(LocalDateTime.now().plusDays(30).plusHours(2));
        event.setLocation("Test venue");
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(50);
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(organizerUser);
        return eventRepository.save(event);
    }

    private Registration createRegistration(
            Event event,
            String attendeeEmail,
            int ticketCount,
            RegistrationStatus status
    ) {
        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setAttendeeName("Integration attendee");
        registration.setAttendeeEmail(attendeeEmail);
        registration.setTicketCount(ticketCount);
        registration.setStatus(status);
        return registration;
    }
}
