package com.evently.backend.registration;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.ticket.EventTicketRepository;
import com.evently.backend.ticket.EventTicketService;
import com.evently.backend.ticket.dto.EventTicketResponse;
import com.evently.backend.ticket.dto.CheckInResponse;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = "evently.ticket.encryption-key=MDEyMzQ1Njc4OUFCQ0RFRjAxMjM0NTY3ODlBQkNERUY=")
class RegistrationConcurrencyTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private EventTicketRepository ticketRepository;

    @Autowired
    private EventTicketService ticketService;

    @Autowired
    private RegistrationService registrationService;

    private User testOrganizer;
    private final List<Long> createdEventIds = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        testOrganizer = userRepository.save(new User(
                "Organizer " + suffix,
                "organizer_" + suffix + "@evently.com",
                "HashPassword123!",
                UserRole.ORGANIZER
        ));
        createdUserIds.add(testOrganizer.getId());
    }

    @AfterEach
    void tearDown() {
        for (Long eventId : createdEventIds) {
            try {
                ticketRepository.deleteByEvent_Id(eventId);
                registrationRepository.deleteByEventId(eventId);
                eventRepository.deleteById(eventId);
            } catch (Exception ignored) {
            }
        }
        createdEventIds.clear();

        for (Long userId : createdUserIds) {
            try {
                userRepository.deleteById(userId);
            } catch (Exception ignored) {
            }
        }
        createdUserIds.clear();
    }

    private Event createPublishedEvent(String title, int capacity) {
        LocalDateTime now = LocalDateTime.now();
        Event event = new Event();
        event.setTitle(title);
        event.setDescription("Description for " + title);
        event.setStartDateTime(now.plusDays(7));
        event.setEndDateTime(now.plusDays(7).plusHours(2));
        event.setLocation("Main Hall, Building A");
        event.setEventType(EventType.PHYSICAL);
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(capacity);
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(testOrganizer);

        Event saved = eventRepository.save(event);
        createdEventIds.add(saved.getId());
        return saved;
    }

    private User createAttendee(String name, String email) {
        User attendee = userRepository.save(new User(
                name,
                email,
                "HashPassword123!",
                UserRole.USER
        ));
        createdUserIds.add(attendee.getId());
        return attendee;
    }

    @Test
    void testNormalRegistration() {
        Event event = createPublishedEvent("Normal Registration Event", 5);

        RegistrationRequest request = new RegistrationRequest("Alice Walker", "alice@example.com", 1);
        RegistrationResponse response = registrationService.register(event.getId(), request);

        assertNotNull(response);
        assertNotNull(response.id());
        assertEquals("Alice Walker", response.attendeeName());
        assertEquals("alice@example.com", response.attendeeEmail());
        assertEquals(1, response.ticketCount());
        assertEquals(RegistrationStatus.CONFIRMED, response.status());

        long bookedTickets = registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(1, bookedTickets);
    }

    @Test
    void testMultiTicketRegistration() {
        Event event = createPublishedEvent("Multi-Ticket Workshop", 10);

        RegistrationRequest request = new RegistrationRequest("Group Leader", "leader@example.com", 4);
        RegistrationResponse response = registrationService.register(event.getId(), request);

        assertNotNull(response);
        assertEquals(4, response.ticketCount());
        assertEquals(RegistrationStatus.CONFIRMED, response.status());

        long bookedTickets = registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(4, bookedTickets);
    }

    @Test
    void testInvalidTicketQuantities() {
        Event event = createPublishedEvent("Validation Event", 10);

        // 0 tickets
        assertThrows(ResponseStatusException.class, () ->
                registrationService.register(event.getId(), new RegistrationRequest("Zero", "zero@example.com", 0))
        );

        // Negative tickets
        assertThrows(ResponseStatusException.class, () ->
                registrationService.register(event.getId(), new RegistrationRequest("Neg", "neg@example.com", -2))
        );

        // More than 5 tickets
        assertThrows(ResponseStatusException.class, () ->
                registrationService.register(event.getId(), new RegistrationRequest("Six", "six@example.com", 6))
        );
    }

    @Test
    void testMultiTicketCapacityExhaustionAndPartialRemaining() {
        Event event = createPublishedEvent("Limited Capacity Gala", 5);

        // 1. User 1 reserves 3 tickets (5 - 3 = 2 remaining)
        RegistrationResponse r1 = registrationService.register(
                event.getId(),
                new RegistrationRequest("Attendee One", "attendee1@example.com", 3)
        );
        assertEquals(3, r1.ticketCount());

        // 2. User 2 requests 3 tickets (only 2 left) -> must fail with 409 CONFLICT
        ResponseStatusException ex2 = assertThrows(ResponseStatusException.class, () ->
                registrationService.register(
                        event.getId(),
                        new RegistrationRequest("Attendee Two", "attendee2@example.com", 3)
                )
        );
        assertEquals(HttpStatus.CONFLICT, ex2.getStatusCode());
        assertTrue(ex2.getReason().contains("Remaining seats: 2, requested: 3"));

        // 3. User 3 requests exactly 2 tickets -> succeeds (5 - 3 - 2 = 0 remaining)
        RegistrationResponse r3 = registrationService.register(
                event.getId(),
                new RegistrationRequest("Attendee Three", "attendee3@example.com", 2)
        );
        assertEquals(2, r3.ticketCount());

        // 4. User 4 requests 1 ticket -> event is now fully booked
        ResponseStatusException ex4 = assertThrows(ResponseStatusException.class, () ->
                registrationService.register(
                        event.getId(),
                        new RegistrationRequest("Attendee Four", "attendee4@example.com", 1)
                )
        );
        assertEquals(HttpStatus.CONFLICT, ex4.getStatusCode());
        assertEquals("This event is fully booked", ex4.getReason());

        long totalBooked = registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(5, totalBooked);
    }

    @Test
    void testMultiTicketCancellationAndReactivation() {
        Event event = createPublishedEvent("Cancellation Multi-Ticket Event", 4);
        User attendeeOne = createAttendee("User One", "user1_" + UUID.randomUUID() + "@example.com");
        String attendeeOneEmail = attendeeOne.getEmail();

        // 1. Register with 3 tickets (1 seat remaining)
        RegistrationResponse r1 = registrationService.register(
                event.getId(),
                new RegistrationRequest("User One", attendeeOneEmail, 3),
                attendeeOne
        );
        assertEquals(3, r1.ticketCount());
        assertEquals(3, registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));

        // 2. Cancel registration -> releases all 3 tickets (4 remaining)
        RegistrationResponse cancelled = registrationService.cancel(
                r1.id(), attendeeOne);
        assertEquals(RegistrationStatus.CANCELLED, cancelled.status());
        assertEquals(0, registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));

        // 3. User Two books 2 tickets (2 remaining)
        RegistrationResponse r2 = registrationService.register(
                event.getId(),
                new RegistrationRequest("User Two", "user2@example.com", 2)
        );
        assertEquals(2, r2.ticketCount());
        assertEquals(2, registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));

        // 4. User One attempts to reactivate with 3 tickets -> insufficient capacity (2 remaining)
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                registrationService.register(
                        event.getId(),
                        new RegistrationRequest("User One", attendeeOneEmail, 3),
                        attendeeOne
                )
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("Remaining seats: 2, requested: 3"));

        // 5. User One reactivates with 2 tickets -> succeeds
        RegistrationResponse reactivated = registrationService.register(
                event.getId(),
                new RegistrationRequest("User One Reactivated", attendeeOneEmail, 2),
                attendeeOne
        );
        assertEquals(RegistrationStatus.CONFIRMED, reactivated.status());
        assertEquals(2, reactivated.ticketCount());
        assertEquals(4, registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));
    }

    @Test
    void testCapacityExhaustion() {
        Event event = createPublishedEvent("Limited Capacity Summit", 2);

        // 1. Register first attendee
        RegistrationResponse r1 = registrationService.register(
                event.getId(),
                new RegistrationRequest("Attendee One", "attendee1@example.com")
        );
        assertNotNull(r1.id());
        assertEquals(RegistrationStatus.CONFIRMED, r1.status());

        // 2. Register second attendee
        RegistrationResponse r2 = registrationService.register(
                event.getId(),
                new RegistrationRequest("Attendee Two", "attendee2@example.com")
        );
        assertNotNull(r2.id());
        assertEquals(RegistrationStatus.CONFIRMED, r2.status());

        // 3. Attempt to register third attendee - must fail with 409 CONFLICT
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                registrationService.register(
                        event.getId(),
                        new RegistrationRequest("Attendee Three", "attendee3@example.com")
                )
        );

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertEquals("This event is fully booked", ex.getReason());

        long confirmedCount = registrationRepository.countByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(2, confirmedCount);
    }

    @Test
    void testCancelledRegistrationReactivationUnderCapacity() {
        Event event = createPublishedEvent("Reactivation Test Event", 1);
        User attendeeOne = createAttendee("User One", "user1_" + UUID.randomUUID() + "@example.com");
        String attendeeOneEmail = attendeeOne.getEmail();

        // 1. Register user
        RegistrationResponse r1 = registrationService.register(
                event.getId(),
                new RegistrationRequest("User One", attendeeOneEmail),
                attendeeOne
        );
        assertEquals(RegistrationStatus.CONFIRMED, r1.status());

        // 2. User cancels registration
        RegistrationResponse cancelled = registrationService.cancel(
                r1.id(), attendeeOne);
        assertEquals(RegistrationStatus.CANCELLED, cancelled.status());
        assertEquals(0, registrationRepository.countByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));

        // 3. Reactivate by registering again
        RegistrationResponse reactivated = registrationService.register(
                event.getId(),
                new RegistrationRequest("User One Updated", attendeeOneEmail),
                attendeeOne
        );
        assertEquals(RegistrationStatus.CONFIRMED, reactivated.status());
        assertEquals(r1.id(), reactivated.id());
        assertEquals(1, registrationRepository.countByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED));

        // 4. Another user tries to register - fails because capacity is full
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                registrationService.register(
                        event.getId(),
                        new RegistrationRequest("User Two", "user2@example.com")
                )
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertEquals("This event is fully booked", ex.getReason());
    }

    @Test
    void testConcurrentMultiTicketRegistrationsDoNotExceedCapacity() throws InterruptedException {
        int capacity = 7;
        int totalThreads = 8;
        Event event = createPublishedEvent("Multi-Ticket Contention Event", capacity);

        ExecutorService executor = Executors.newFixedThreadPool(totalThreads);
        CountDownLatch readyLatch = new CountDownLatch(totalThreads);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(totalThreads);

        List<RegistrationResponse> successList = Collections.synchronizedList(new ArrayList<>());
        List<ResponseStatusException> conflictList = Collections.synchronizedList(new ArrayList<>());
        List<Throwable> unexpectedList = Collections.synchronizedList(new ArrayList<>());

        // Each thread requests between 2 and 3 tickets
        int[] requestedQuantities = {2, 3, 2, 3, 2, 2, 3, 2};

        for (int i = 0; i < totalThreads; i++) {
            final int index = i;
            final int tickets = requestedQuantities[i];
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    startLatch.await();

                    RegistrationRequest request = new RegistrationRequest(
                            "Concurrent User " + index,
                            "multi_concurrent_" + index + "_" + UUID.randomUUID().toString().substring(0, 6) + "@example.com",
                            tickets
                    );

                    RegistrationResponse response = registrationService.register(event.getId(), request);
                    successList.add(response);
                } catch (ResponseStatusException rse) {
                    conflictList.add(rse);
                } catch (Throwable t) {
                    unexpectedList.add(t);
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        assertTrue(readyLatch.await(5, TimeUnit.SECONDS), "Threads timed out preparing");
        startLatch.countDown();
        assertTrue(doneLatch.await(15, TimeUnit.SECONDS), "Concurrent execution timed out");
        executor.shutdown();

        assertEquals(0, unexpectedList.size(), "Unexpected errors: " + unexpectedList);
        assertFalse(successList.isEmpty(), "At least one registration must succeed");
        assertFalse(conflictList.isEmpty(), "At least one registration must conflict");

        // Sum of booked tickets in successful responses
        int totalBookedTicketsFromResponses = successList.stream().mapToInt(RegistrationResponse::ticketCount).sum();
        assertTrue(totalBookedTicketsFromResponses <= capacity, "Booked tickets exceeded capacity! Booked: " + totalBookedTicketsFromResponses);

        // Sum of booked tickets in database
        long dbTotalTickets = registrationRepository.sumTicketsByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(totalBookedTicketsFromResponses, dbTotalTickets, "Database total tickets must match successful responses");
        assertTrue(dbTotalTickets <= capacity, "Database total tickets exceeded capacity!");

        // All rejected requests had 409 CONFLICT
        for (ResponseStatusException rse : conflictList) {
            assertEquals(HttpStatus.CONFLICT, rse.getStatusCode());
        }
    }

    @Test
    void simultaneousScansOnlyCheckInOneTicketOnce() throws Exception {
        Event event = createPublishedEvent("Concurrent Check-in Event", 2);
        User attendee = createAttendee("Check-in attendee", "checkin-" + UUID.randomUUID() + "@example.com");
        RegistrationResponse registration = registrationService.register(
                event.getId(),
                new RegistrationRequest("Check-in attendee", attendee.getEmail(), 1),
                attendee
        );
        EventTicketResponse ticket = ticketService.getMyTickets(attendee).get(0);

        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch readyLatch = new CountDownLatch(2);
        CountDownLatch startLatch = new CountDownLatch(1);
        List<java.util.concurrent.Future<CheckInResponse>> results = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            results.add(executor.submit(() -> {
                readyLatch.countDown();
                assertTrue(startLatch.await(5, TimeUnit.SECONDS));
                return ticketService.checkIn(event.getId(), ticket.ticketCode(), testOrganizer);
            }));
        }

        assertTrue(readyLatch.await(5, TimeUnit.SECONDS));
        startLatch.countDown();
        CheckInResponse first = results.get(0).get(10, TimeUnit.SECONDS);
        CheckInResponse second = results.get(1).get(10, TimeUnit.SECONDS);
        executor.shutdown();

        assertEquals(1, registration.ticketCount());
        assertNotEquals(first.accepted(), second.accepted());
        assertEquals(1, ticketRepository.countByEvent_IdAndStatus(
                event.getId(),
                com.evently.backend.ticket.EventTicketStatus.CHECKED_IN
        ));
    }

    @Test
    void testConcurrentRegistrationsDoNotExceedCapacity() throws InterruptedException {
        int capacity = 3;
        int totalThreads = 10;
        Event event = createPublishedEvent("High Contention Concert", capacity);

        ExecutorService executor = Executors.newFixedThreadPool(totalThreads);
        CountDownLatch readyLatch = new CountDownLatch(totalThreads);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(totalThreads);

        List<RegistrationResponse> successList = Collections.synchronizedList(new ArrayList<>());
        List<ResponseStatusException> conflictList = Collections.synchronizedList(new ArrayList<>());
        List<Throwable> unexpectedList = Collections.synchronizedList(new ArrayList<>());

        for (int i = 1; i <= totalThreads; i++) {
            final int index = i;
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    // Wait for all threads to be ready so they hit the DB simultaneously
                    startLatch.await();

                    RegistrationRequest request = new RegistrationRequest(
                            "Concurrent User " + index,
                            "concurrent_" + index + "_" + UUID.randomUUID().toString().substring(0, 6) + "@example.com"
                    );

                    RegistrationResponse response = registrationService.register(event.getId(), request);
                    successList.add(response);
                } catch (ResponseStatusException rse) {
                    conflictList.add(rse);
                } catch (Throwable t) {
                    unexpectedList.add(t);
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        // Wait until all threads are prepped
        assertTrue(readyLatch.await(5, TimeUnit.SECONDS), "Threads timed out preparing");

        // Fire all threads simultaneously
        startLatch.countDown();

        // Wait for all threads to finish
        assertTrue(doneLatch.await(15, TimeUnit.SECONDS), "Concurrent execution timed out");
        executor.shutdown();

        // Verifications
        assertEquals(0, unexpectedList.size(), "Unexpected errors occurred: " + unexpectedList);
        assertEquals(capacity, successList.size(), "Exactly " + capacity + " registrations must succeed");
        assertEquals(totalThreads - capacity, conflictList.size(), "Exactly " + (totalThreads - capacity) + " registrations must be rejected with 409 Conflict");

        for (ResponseStatusException rse : conflictList) {
            assertEquals(HttpStatus.CONFLICT, rse.getStatusCode());
            assertEquals("This event is fully booked", rse.getReason());
        }

        // Verify database state: confirmed count must strictly equal capacity
        long dbConfirmedCount = registrationRepository.countByEventIdAndStatus(event.getId(), RegistrationStatus.CONFIRMED);
        assertEquals(capacity, dbConfirmedCount, "Database confirmed registrations must strictly equal event capacity");
    }
}
