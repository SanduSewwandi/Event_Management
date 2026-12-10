package com.evently.backend.registration;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.registration.RegistrationClaimToken;
import com.evently.backend.registration.RegistrationClaimTokenRepository;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.ticket.EventTicketRepository;
import com.evently.backend.ticket.EventTicketService;
import com.evently.backend.ticket.dto.EventTicketResponse;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import com.evently.backend.user.UserSession;
import com.evently.backend.user.UserSessionRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "evently.mail.enabled=true",
                "spring.mail.host=test-smtp",
                "evently.ticket.encryption-key=MDEyMzQ1Njc4OUFCQ0RFRjAxMjM0NTY3ODlBQkNERUY="
        }
)
@Import(RegistrationAuthorizationIntegrationTest.MailTestConfiguration.class)
class RegistrationAuthorizationIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserSessionRepository userSessionRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private EventTicketRepository ticketRepository;

    @Autowired
    private EventTicketService ticketService;

    @Autowired
    private RegistrationClaimTokenRepository claimTokenRepository;

    @Autowired
    private CapturingMailSender mailSender;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private final RestTemplate restTemplate = new RestTemplate();
    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final List<Long> createdUserIds = new ArrayList<>();
    private final List<Long> createdEventIds = new ArrayList<>();
    private String baseUrl;

    @BeforeEach
    void setUp() {
        baseUrl = "http://localhost:" + port + "/api";
        restTemplate.setErrorHandler(response -> false);
        mailSender.clear();
    }

    @AfterEach
    void tearDown() {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            for (Long eventId : createdEventIds) {
                claimTokenRepository.deleteByRegistration_Event_Id(eventId);
                ticketRepository.deleteByEvent_Id(eventId);
                registrationRepository.deleteByEventId(eventId);
                eventRepository.deleteById(eventId);
            }
            createdEventIds.clear();

            for (Long userId : createdUserIds) {
                userSessionRepository.deleteByUserId(userId);
                userRepository.deleteById(userId);
            }
            createdUserIds.clear();
        });
    }

    @Test
    void organizerCanOnlyListRegistrationsForTheirOwnEvents() {
        User organizerA = createUser(UserRole.ORGANIZER);
        User organizerB = createUser(UserRole.ORGANIZER);
        Event eventA = createEvent(organizerA);
        Event eventB = createEvent(organizerB);
        Registration registrationA = createRegistration(eventA, "attendee-a@example.com");
        Registration registrationB = createRegistration(eventB, "attendee-b@example.com");
        String organizerAToken = createSession(organizerA);

        ResponseEntity<RegistrationResponse[]> response = restTemplate.exchange(
                baseUrl + "/registrations",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(organizerAToken)),
                RegistrationResponse[].class
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(1, response.getBody().length);
        assertEquals(registrationA.getId(), response.getBody()[0].id());
        assertNotEquals(registrationB.getId(), response.getBody()[0].id());
    }

    @Test
    void adminCanListRegistrationsAcrossOrganizers() {
        User organizerA = createUser(UserRole.ORGANIZER);
        User organizerB = createUser(UserRole.ORGANIZER);
        User admin = createUser(UserRole.ADMIN);
        Registration registrationA = createRegistration(createEvent(organizerA), "attendee-a@example.com");
        Registration registrationB = createRegistration(createEvent(organizerB), "attendee-b@example.com");
        String adminToken = createSession(admin);

        ResponseEntity<RegistrationResponse[]> response = restTemplate.exchange(
                baseUrl + "/registrations",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(adminToken)),
                RegistrationResponse[].class
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        List<Long> returnedIds = List.of(response.getBody()).stream()
                .map(RegistrationResponse::id)
                .toList();
        assertTrue(returnedIds.contains(registrationA.getId()));
        assertTrue(returnedIds.contains(registrationB.getId()));
    }

    @Test
    void userCannotListOrganizerRegistrations() {
        User user = createUser(UserRole.USER);
        String userToken = createSession(user);

        ResponseEntity<String> response = restTemplate.exchange(
                baseUrl + "/registrations",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(userToken)),
                String.class
        );

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
    }

    @Test
    void anonymousUserCannotViewRegistrationById() {
        Registration registration = createRegistration(createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com");

        assertEquals(HttpStatus.UNAUTHORIZED, getRegistration(registration.getId(), null).getStatusCode());
    }

    @Test
    void invalidTokenCannotViewRegistrationById() {
        Registration registration = createRegistration(createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com");

        assertEquals(HttpStatus.UNAUTHORIZED,
                getRegistration(registration.getId(), "invalid-" + UUID.randomUUID()).getStatusCode());
    }

    @Test
    void userCannotViewAnotherUsersRegistration() {
        User attendee = createUser(UserRole.USER, "attendee@example.com");
        User owner = createUser(UserRole.USER, "owner@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), owner, attendee.getEmail(), 1);
        String token = createSession(attendee);

        ResponseEntity<String> response = getRegistration(registration.getId(), token);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertDoesNotExposeAttendee(response, registration);
    }

    @Test
    void userCanViewTheirOwnRegistration() {
        User attendee = createUser(UserRole.USER);
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), attendee, 1);
        String token = createSession(attendee);

        ResponseEntity<String> response = getRegistration(registration.getId(), token);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().contains(registration.getId().toString()));
    }

    @Test
    void organizerCannotViewAnotherOrganizersEventRegistration() {
        User organizerA = createUser(UserRole.ORGANIZER);
        User organizerB = createUser(UserRole.ORGANIZER);
        Registration registration = createRegistration(createEvent(organizerB), "attendee@example.com");

        ResponseEntity<String> response =
                getRegistration(registration.getId(), createSession(organizerA));

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertDoesNotExposeAttendee(response, registration);
    }

    @Test
    void organizerCanViewTheirOwnEventRegistration() {
        User organizer = createUser(UserRole.ORGANIZER);
        Registration registration = createRegistration(createEvent(organizer), "attendee@example.com");

        ResponseEntity<String> response =
                getRegistration(registration.getId(), createSession(organizer));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().contains(registration.getId().toString()));
    }

    @Test
    void adminCanViewAnyRegistration() {
        Registration registration = createRegistration(createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com");

        ResponseEntity<String> response =
                getRegistration(registration.getId(), createSession(createUser(UserRole.ADMIN)));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().contains(registration.getId().toString()));
    }

    @Test
    void anonymousUserCannotCancelRegistration() throws Exception {
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com", 3);

        assertUnauthorizedCancellationLeavesRegistrationUnchanged(registration, null);
    }

    @Test
    void invalidTokenCannotCancelRegistration() throws Exception {
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com", 3);

        assertUnauthorizedCancellationLeavesRegistrationUnchanged(
                registration, "invalid-" + UUID.randomUUID());
    }

    @Test
    void expiredTokenCannotCancelRegistration() throws Exception {
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "attendee@example.com", 3);
        User attendee = createUser(UserRole.USER);
        UserSession expiredSession = new UserSession(
                UUID.randomUUID().toString(), attendee, LocalDateTime.now().minusHours(1));
        String token = userSessionRepository.save(expiredSession).getToken();

        assertUnauthorizedCancellationLeavesRegistrationUnchanged(registration, token);
    }

    @Test
    void userCannotCancelAnotherUsersRegistration() throws Exception {
        User owner = createUser(UserRole.USER, "owner@example.com");
        User otherUserWithMatchingAttendeeEmail =
                createUser(UserRole.USER, "attendee@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)),
                owner,
                otherUserWithMatchingAttendeeEmail.getEmail(),
                3);
        String token = createSession(otherUserWithMatchingAttendeeEmail);

        ResponseEntity<String> response = cancelRegistration(registration.getId(), token);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertRegistrationUnchanged(registration);
    }

    @Test
    void userCanCancelTheirOwnRegistration() throws Exception {
        User attendee = createUser(UserRole.USER);
        Event event = createEvent(createUser(UserRole.ORGANIZER));
        Registration registration = createRegistration(event, attendee, 3);

        ResponseEntity<String> response =
                cancelRegistration(registration.getId(), createSession(attendee));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(RegistrationStatus.CANCELLED,
                registrationRepository.findById(registration.getId()).orElseThrow().getStatus());
        assertEquals(0, registrationRepository.sumTicketsByEventIdAndStatus(
                event.getId(), RegistrationStatus.CONFIRMED));
    }

    @Test
    void organizerCannotCancelAnotherUsersRegistration() throws Exception {
        User organizer = createUser(UserRole.ORGANIZER);
        Event event = createEvent(organizer);
        Registration registration = createRegistration(event, "attendee@example.com", 3);

        ResponseEntity<String> response =
                cancelRegistration(registration.getId(), createSession(organizer));

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertRegistrationUnchanged(registration);
    }

    @Test
    void adminCanCancelAnyRegistration() throws Exception {
        Event event = createEvent(createUser(UserRole.ORGANIZER));
        Registration registration = createRegistration(event, "attendee@example.com", 3);

        ResponseEntity<String> response =
                cancelRegistration(registration.getId(), createSession(createUser(UserRole.ADMIN)));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(0, registrationRepository.sumTicketsByEventIdAndStatus(
                event.getId(), RegistrationStatus.CONFIRMED));
    }

    @Test
    void guestRegistrationEmailCannotBeClaimedByAccountWithoutEmailVerification() throws Exception {
        User claimant = createUser(UserRole.USER, "guest-claim@example.com");
        Event event = createEvent(createUser(UserRole.ORGANIZER));
        Registration guestRegistration =
                createRegistration(event, "guest-claim@example.com", 2);

        ResponseEntity<String> claimRequest = requestClaim(
                guestRegistration.getId(), createSession(claimant));
        assertEquals(HttpStatus.ACCEPTED, claimRequest.getStatusCode());
        assertNull(registrationRepository.findById(guestRegistration.getId()).orElseThrow()
                .getAttendeeUser());

        String claimantToken = createSession(claimant);
        assertEquals(HttpStatus.FORBIDDEN,
                getRegistration(guestRegistration.getId(), claimantToken).getStatusCode());
        ResponseEntity<String> cancellation =
                cancelRegistration(guestRegistration.getId(), claimantToken);
        assertEquals(HttpStatus.FORBIDDEN, cancellation.getStatusCode());
        ResponseEntity<RegistrationResponse[]> myRegistrations = restTemplate.exchange(
                baseUrl + "/registrations/my-registrations",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(claimantToken)),
                RegistrationResponse[].class
        );
        assertEquals(HttpStatus.OK, myRegistrations.getStatusCode());
        assertNotNull(myRegistrations.getBody());
        assertEquals(0, myRegistrations.getBody().length);
        assertRegistrationUnchanged(guestRegistration);
    }

    @Test
    void guestRegistrationCanBeClaimedOnlyAfterEmailTokenVerification() {
        User claimant = createUser(UserRole.USER, "verified-claim@example.com");
        Registration guestRegistration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "verified-claim@example.com", 2);
        String sessionToken = createSession(claimant);

        assertEquals(HttpStatus.ACCEPTED,
                requestClaim(guestRegistration.getId(), sessionToken).getStatusCode());
        String verificationToken = lastSentToken("verified-claim@example.com");

        ResponseEntity<String> verification =
                verifyClaim(verificationToken, sessionToken);

        assertEquals(HttpStatus.OK, verification.getStatusCode());
        assertEquals(claimant.getId(), registrationRepository
                .findById(guestRegistration.getId()).orElseThrow()
                .getAttendeeUser().getId());
        assertEquals(HttpStatus.OK,
                getRegistration(guestRegistration.getId(), sessionToken).getStatusCode());
    }

    @Test
    void invalidGuestClaimTokenIsRejectedWithoutChangingRegistration() {
        User claimant = createUser(UserRole.USER, "invalid-claim@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "invalid-claim@example.com", 2);
        String sessionToken = createSession(claimant);
        requestClaim(registration.getId(), sessionToken);

        ResponseEntity<String> response =
                verifyClaim("invalid-" + UUID.randomUUID(), sessionToken);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNull(registrationRepository.findById(registration.getId()).orElseThrow()
                .getAttendeeUser());
        assertRegistrationUnchanged(registration);
    }

    @Test
    void expiredGuestClaimTokenIsRejectedWithoutChangingRegistration() {
        User claimant = createUser(UserRole.USER, "expired-claim@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "expired-claim@example.com", 2);
        String sessionToken = createSession(claimant);
        requestClaim(registration.getId(), sessionToken);
        String token = lastSentToken("expired-claim@example.com");

        RegistrationClaimToken storedToken = claimTokenRepository
                .findByRegistration_IdAndClaimant_Id(registration.getId(), claimant.getId())
                .orElseThrow();
        storedToken.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        claimTokenRepository.saveAndFlush(storedToken);

        ResponseEntity<String> response = verifyClaim(token, sessionToken);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNull(registrationRepository.findById(registration.getId()).orElseThrow()
                .getAttendeeUser());
        assertRegistrationUnchanged(registration);
    }

    @Test
    void guestClaimTokenCannotBeReused() {
        User claimant = createUser(UserRole.USER, "single-use-claim@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "single-use-claim@example.com", 2);
        String sessionToken = createSession(claimant);
        requestClaim(registration.getId(), sessionToken);
        String token = lastSentToken("single-use-claim@example.com");

        assertEquals(HttpStatus.OK, verifyClaim(token, sessionToken).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, verifyClaim(token, sessionToken).getStatusCode());
        assertEquals(claimant.getId(), registrationRepository.findById(registration.getId())
                .orElseThrow().getAttendeeUser().getId());
    }

    @Test
    void guestClaimTokenCannotBeUsedByAnotherAccount() {
        User claimant = createUser(UserRole.USER, "token-owner@example.com");
        User otherUser = createUser(UserRole.USER, "token-other@example.com");
        Registration registration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "token-owner@example.com", 2);
        String claimantSession = createSession(claimant);
        requestClaim(registration.getId(), claimantSession);
        String token = lastSentToken("token-owner@example.com");

        assertEquals(HttpStatus.BAD_REQUEST,
                verifyClaim(token, createSession(otherUser)).getStatusCode());
        assertNull(registrationRepository.findById(registration.getId()).orElseThrow()
                .getAttendeeUser());
        assertEquals(HttpStatus.OK, verifyClaim(token, claimantSession).getStatusCode());
    }

    @Test
    void publicGuestAndAuthenticatedRegistrationLinkingArePreserved() {
        Event event = createEvent(createUser(UserRole.ORGANIZER));
        ResponseEntity<RegistrationResponse> guestResponse = restTemplate.postForEntity(
                baseUrl + "/registrations/events/" + event.getId(),
                new RegistrationRequest("Guest", "public-guest@example.com", 2),
                RegistrationResponse.class
        );
        assertEquals(HttpStatus.CREATED, guestResponse.getStatusCode());
        Registration guest = registrationRepository.findById(guestResponse.getBody().id()).orElseThrow();
        assertNull(guest.getAttendeeUser());
        assertEquals(2, guest.getTicketCount());

        User attendee = createUser(
                UserRole.USER,
                "account-owner-" + UUID.randomUUID() + "@example.com"
        );
        HttpHeaders headers = bearerHeaders(createSession(attendee));
        headers.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<RegistrationResponse> accountResponse = restTemplate.postForEntity(
                baseUrl + "/registrations/events/" + event.getId(),
                new HttpEntity<>(
                        new RegistrationRequest("Account attendee", "different-attendee@example.com", 1),
                        headers),
                RegistrationResponse.class
        );
        assertEquals(HttpStatus.CREATED, accountResponse.getStatusCode());
        Registration accountRegistration = registrationRepository
                .findById(accountResponse.getBody().id()).orElseThrow();
        assertEquals(attendee.getId(), accountRegistration.getAttendeeUser().getId());
    }

    @Test
    void cancelledGuestRegistrationRequiresClaimBeforeReactivation() {
        Registration guestRegistration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "cancelled-guest@example.com", 2);
        guestRegistration.setStatus(RegistrationStatus.CANCELLED);
        registrationRepository.saveAndFlush(guestRegistration);

        ResponseEntity<String> response = restTemplate.postForEntity(
                baseUrl + "/registrations/events/" + guestRegistration.getEvent().getId(),
                new RegistrationRequest("Guest", "cancelled-guest@example.com", 2),
                String.class
        );

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals(RegistrationStatus.CANCELLED,
                registrationRepository.findById(guestRegistration.getId()).orElseThrow().getStatus());
        assertEquals(0, registrationRepository.sumTicketsByEventIdAndStatus(
                guestRegistration.getEvent().getId(), RegistrationStatus.CONFIRMED));
    }

    @Test
    void guestRegistrationsAreNotIncludedByEmailInMyRegistrations() {
        User attendee = createUser(UserRole.USER, "same-email@example.com");
        createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)), "same-email@example.com", 1);
        Registration accountRegistration = createRegistration(
                createEvent(createUser(UserRole.ORGANIZER)),
                attendee,
                "other-attendee@example.com",
                1);
        ticketService.issueTicketsForConfirmation(accountRegistration);

        ResponseEntity<RegistrationResponse[]> response = restTemplate.exchange(
                baseUrl + "/registrations/my-registrations",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(createSession(attendee))),
                RegistrationResponse[].class
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(1, response.getBody().length);
        assertEquals(accountRegistration.getId(), response.getBody()[0].id());

        ResponseEntity<EventTicketResponse[]> tickets = restTemplate.exchange(
                baseUrl + "/tickets/my-tickets",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(createSession(attendee))),
                EventTicketResponse[].class
        );
        assertEquals(HttpStatus.OK, tickets.getStatusCode());
        assertNotNull(tickets.getBody());
        assertEquals(1, tickets.getBody().length);
        assertEquals(accountRegistration.getEvent().getId(), tickets.getBody()[0].eventId());
    }

    @Test
    void claimMailFailsClosedWhenEmailDeliveryIsDisabled() {
        RegistrationClaimEmailSender disabledSender =
                new RegistrationClaimEmailSender(mailSender, "noreply@example.com", "", false, 15);

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> disabledSender.sendClaimToken("user@example.com", "token"));
        assertTrue(mailSender.sentMessages().isEmpty());
    }

    private ResponseEntity<String> getRegistration(Long registrationId, String token) {
        HttpHeaders headers = token == null ? new HttpHeaders() : bearerHeaders(token);
        return restTemplate.exchange(
                baseUrl + "/registrations/" + registrationId,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );
    }

    private ResponseEntity<String> requestClaim(Long registrationId, String token) {
        return restTemplate.exchange(
                baseUrl + "/registrations/" + registrationId + "/claim",
                HttpMethod.POST,
                new HttpEntity<>(bearerHeaders(token)),
                String.class
        );
    }

    private ResponseEntity<String> verifyClaim(String verificationToken, String sessionToken) {
        HttpHeaders headers = bearerHeaders(sessionToken);
        headers.setContentType(MediaType.APPLICATION_JSON);
        return restTemplate.postForEntity(
                baseUrl + "/registrations/claim/verify",
                new HttpEntity<>("{\"token\":\"" + verificationToken + "\"}", headers),
                String.class
        );
    }

    private String lastSentToken(String expectedRecipient) {
        List<SimpleMailMessage> messages = mailSender.sentMessages();
        assertFalse(messages.isEmpty());
        assertEquals(1, messages.size());
        assertArrayEquals(new String[]{expectedRecipient}, messages.get(0).getTo());
        return messages.get(0).getText().split("\\R")[2].trim();
    }

    private ResponseEntity<String> cancelRegistration(Long registrationId, String token)
            throws IOException, InterruptedException {
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/registrations/" + registrationId + "/cancel"))
                .method("PATCH", HttpRequest.BodyPublishers.noBody());
        if (token != null) {
            requestBuilder.header("Authorization", "Bearer " + token);
        }
        HttpResponse<String> response = httpClient.send(
                requestBuilder.build(), HttpResponse.BodyHandlers.ofString());
        return ResponseEntity.status(response.statusCode()).body(response.body());
    }

    private void assertUnauthorizedCancellationLeavesRegistrationUnchanged(
            Registration registration, String token) throws IOException, InterruptedException {
        ResponseEntity<String> response = cancelRegistration(registration.getId(), token);

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertRegistrationUnchanged(registration);
    }

    private void assertRegistrationUnchanged(Registration registration) {
        Registration persisted = registrationRepository.findById(registration.getId()).orElseThrow();
        assertEquals(RegistrationStatus.CONFIRMED, persisted.getStatus());
        assertEquals(registration.getTicketCount().longValue(), registrationRepository.sumTicketsByEventIdAndStatus(
                registration.getEvent().getId(), RegistrationStatus.CONFIRMED));
    }

    private void assertDoesNotExposeAttendee(
            ResponseEntity<String> response, Registration registration) {
        assertNotNull(response.getBody());
        assertFalse(response.getBody().contains(registration.getAttendeeEmail()));
        assertFalse(response.getBody().contains(registration.getAttendeeName()));
    }

    private HttpHeaders bearerHeaders(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return headers;
    }

    private User createUser(String role) {
        return createUser(role, role.toLowerCase() + "-" + UUID.randomUUID() + "@evently.test");
    }

    private User createUser(String role, String email) {
        User user = new User(
                "Test " + role,
                email,
                passwordEncoder.encode("password123"),
                role
        );
        User saved = userRepository.save(user);
        createdUserIds.add(saved.getId());
        return saved;
    }

    private String createSession(User user) {
        UserSession session = new UserSession(
                UUID.randomUUID().toString(),
                user,
                LocalDateTime.now().plusHours(24)
        );
        return userSessionRepository.save(session).getToken();
    }

    private Event createEvent(User organizer) {
        Event event = new Event();
        event.setTitle("Authorization test event " + UUID.randomUUID());
        event.setDescription("Event used by registration authorization integration tests");
        event.setStartDateTime(LocalDateTime.now().plusDays(7));
        event.setEndDateTime(LocalDateTime.now().plusDays(7).plusHours(2));
        event.setLocation("Test venue");
        event.setEventType(EventType.PHYSICAL);
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(10);
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(organizer);
        Event saved = eventRepository.save(event);
        createdEventIds.add(saved.getId());
        return saved;
    }

    private Registration createRegistration(Event event, String attendeeEmail) {
        return createRegistration(event, attendeeEmail, 1);
    }

    private Registration createRegistration(Event event, String attendeeEmail, int ticketCount) {
        return createRegistration(event, null, attendeeEmail, ticketCount);
    }

    private Registration createRegistration(Event event, User attendeeUser, int ticketCount) {
        return createRegistration(event, attendeeUser, attendeeUser.getEmail(), ticketCount);
    }

    private Registration createRegistration(
            Event event, User attendeeUser, String attendeeEmail, int ticketCount) {
        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setAttendeeUser(attendeeUser);
        registration.setAttendeeName("Test attendee");
        registration.setAttendeeEmail(attendeeEmail);
        registration.setTicketCount(ticketCount);
        registration.setStatus(RegistrationStatus.CONFIRMED);
        return registrationRepository.save(registration);
    }

    @TestConfiguration
    static class MailTestConfiguration {
        @Bean
        @Primary
        CapturingMailSender capturingMailSender() {
            return new CapturingMailSender();
        }
    }

    static class CapturingMailSender extends JavaMailSenderImpl {
        private final List<SimpleMailMessage> sentMessages = new CopyOnWriteArrayList<>();

        @Override
        public void send(SimpleMailMessage message) {
            sentMessages.add(new SimpleMailMessage(message));
        }

        @Override
        public void send(SimpleMailMessage... messages) {
            for (SimpleMailMessage message : messages) {
                send(message);
            }
        }

        List<SimpleMailMessage> sentMessages() {
            return List.copyOf(sentMessages);
        }

        void clear() {
            sentMessages.clear();
        }
    }
}
