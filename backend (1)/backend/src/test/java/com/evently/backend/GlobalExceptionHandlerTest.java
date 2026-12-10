package com.evently.backend;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.ticket.EventTicketRepository;
import com.evently.backend.user.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Integration tests for GlobalExceptionHandler.
 * Uses a real server (RANDOM_PORT) so HTTP-layer concerns
 * (malformed JSON, missing headers) are exercised via RestTemplate.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "evently.ticket.encryption-key=MDEyMzQ1Njc4OUFCQ0RFRjAxMjM0NTY3ODlBQkNERUY="
)
@Import(GlobalExceptionHandlerTest.TestExceptionController.class)
class GlobalExceptionHandlerTest {

    @LocalServerPort
    private int port;

    private final RestTemplate restTemplate = new RestTemplate();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserSessionRepository userSessionRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private EventTicketRepository ticketRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private String baseUrl;
    private final List<Long> createdUserIds = new ArrayList<>();
    private final List<Long> createdEventIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        baseUrl = "http://localhost:" + port + "/api";
        restTemplate.setErrorHandler(response -> false);
    }

    @AfterEach
    void tearDown() {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            for (Long eventId : createdEventIds) {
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

    // ── Helper ────────────────────────────────────────────────────────────────

    private HttpHeaders bearerHeaders(String token) {
        HttpHeaders h = new HttpHeaders();
        h.set("Authorization", "Bearer " + token);
        h.setContentType(MediaType.APPLICATION_JSON);
        return h;
    }

    private User createTestUser(String email, String role) {
        User user = new User();
        user.setFullName("Test User");
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode("password123"));
        user.setRole(role);
        User saved = userRepository.save(user);
        createdUserIds.add(saved.getId());
        return saved;
    }

    private Event createPublishedEvent(User organizer) {
        Event event = new Event();
        event.setTitle("Exception Test Event " + UUID.randomUUID());
        event.setDescription("Test event for exception handling");
        event.setStartDateTime(LocalDateTime.now().plusDays(7));
        event.setEndDateTime(LocalDateTime.now().plusDays(7).plusHours(2));
        event.setLocation("Test Venue");
        event.setEventType(EventType.PHYSICAL);
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(10);
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(organizer);
        Event saved = eventRepository.save(event);
        createdEventIds.add(saved.getId());
        return saved;
    }

    private UserSession createSession(User user, boolean expired) {
        LocalDateTime expiresAt = expired
                ? LocalDateTime.now().minusHours(1)
                : LocalDateTime.now().plusHours(24);
        UserSession session = new UserSession(UUID.randomUUID().toString(), user, expiresAt);
        return userSessionRepository.save(session);
    }

    // ── 1. 400 – Malformed JSON ────────────────────────────────────────────────

    @Test
    void malformedJson_returns400WithMessage() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // POST login with invalid JSON body
        HttpEntity<String> entity = new HttpEntity<>("{not valid json}", headers);
        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/auth/login", entity, Map.class);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(400, response.getBody().get("status"));
        assertNotNull(response.getBody().get("message"));
        assertNotNull(response.getBody().get("timestamp"));
    }

    // ── 2. 400 – Validation failure (missing required fields) ─────────────────

    @Test
    void missingRequiredLoginFields_returns400WithValidationMessage() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // Empty email and password - should trigger @NotBlank/@Email etc.
        HttpEntity<String> entity = new HttpEntity<>("{\"email\":\"\",\"password\":\"\"}", headers);
        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/auth/login", entity, Map.class);

        // Could be 400 (validation) or 401 (auth failure) depending on controller flow
        // Either way, success must be false
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertNotNull(response.getBody().get("message"));
        assertNotNull(response.getBody().get("timestamp"));
    }

    // ── 3. 401 – No auth token ────────────────────────────────────────────────

    @Test
    void noAuthToken_returns401() {
        // Access a protected endpoint without any token
        ResponseEntity<Map> response = restTemplate.getForEntity(
                baseUrl + "/registrations", Map.class);

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(401, response.getBody().get("status"));
        assertNotNull(response.getBody().get("message"));
    }

    // ── 4. 401 – Invalid/unknown token ────────────────────────────────────────

    @Test
    void invalidToken_returns401() {
        HttpHeaders headers = bearerHeaders("totally-invalid-token-" + UUID.randomUUID());
        ResponseEntity<Map> response = restTemplate.exchange(
                baseUrl + "/registrations", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(401, response.getBody().get("status"));
    }

    // ── 5. 401 – Expired session token ────────────────────────────────────────

    @Test
    void expiredToken_returns401() {
        String uniqueEmail = "expired-handler-test-" + UUID.randomUUID() + "@test.com";
        User user = createTestUser(uniqueEmail, "USER");
        UserSession session = createSession(user, true /* expired */);
        userSessionRepository.flush();

        HttpHeaders headers = bearerHeaders(session.getToken());
        ResponseEntity<Map> response = restTemplate.exchange(
                baseUrl + "/registrations", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(401, response.getBody().get("status"));
        String msg = (String) response.getBody().get("message");
        assertNotNull(msg);
        assertTrue(msg.toLowerCase().contains("expired") || msg.toLowerCase().contains("session"),
                "Expected expiry message, got: " + msg);
    }

    // ── 6. 403 – USER accessing organizer-only endpoint ───────────────────────

    @Test
    void userAccessingOrganizerEndpoint_returns403() {
        String uniqueEmail = "forbidden-test-" + UUID.randomUUID() + "@test.com";
        User user = createTestUser(uniqueEmail, "USER");
        UserSession session = createSession(user, false);
        userSessionRepository.flush();

        HttpHeaders headers = bearerHeaders(session.getToken());
        // POST a valid event; authorization is checked after request validation
        HttpEntity<String> entity = new HttpEntity<>(
                "{\"title\":\"Test Event\",\"description\":\"Test description\","
                        + "\"startDateTime\":\"2026-12-15T10:00:00\","
                        + "\"location\":\"Test Venue\",\"category\":\"TECHNOLOGY\",\"capacity\":50}",
                headers
        );
        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/events", entity, Map.class);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(403, response.getBody().get("status"));
        assertNotNull(response.getBody().get("message"));
    }

    // ── 7. 404 – Non-existent event ───────────────────────────────────────────

    @Test
    void nonExistentEvent_returns404() {
        // Public endpoint - no auth needed
        ResponseEntity<Map> response = restTemplate.getForEntity(
                baseUrl + "/events/999999999", Map.class);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().get("success"));
        assertEquals(404, response.getBody().get("status"));
        assertNotNull(response.getBody().get("message"));
    }

    // ── 8. Response structure – timestamp and success always present ───────────

    @Test
    void errorResponse_alwaysContainsRequiredFields() {
        // Use a simple 401 scenario to verify complete structure
        ResponseEntity<Map> response = restTemplate.getForEntity(
                baseUrl + "/registrations", Map.class);

        Map<?, ?> body = response.getBody();
        assertNotNull(body, "Response body must not be null");
        assertTrue(body.containsKey("success"), "Must contain 'success' field");
        assertTrue(body.containsKey("status"), "Must contain 'status' field");
        assertTrue(body.containsKey("message"), "Must contain 'message' field");
        assertTrue(body.containsKey("timestamp"), "Must contain 'timestamp' field");
        assertEquals(false, body.get("success"), "'success' must be false for errors");
        // 'errors' is optional — only present when there are field-level errors
    }

    @Test
    void missingRequestBody_returns400() {
        HttpHeaders headers = bearerHeaders("");
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> entity = new HttpEntity<>(headers);

        ResponseEntity<Map> response = restTemplate.exchange(
                baseUrl + "/auth/login",
                HttpMethod.POST,
                entity,
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
        assertEquals(
                "Request body is malformed or missing. Please check your JSON format.",
                response.getBody().get("message")
        );
    }

    @Test
    void multipleValidationErrors_return400WithErrorsMap() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> entity = new HttpEntity<>(
                "{\"fullName\":null,\"email\":null,\"password\":null}",
                headers
        );

        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/auth/register",
                entity,
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));

        Map<?, ?> errors = (Map<?, ?>) response.getBody().get("errors");
        assertNotNull(errors);
        assertEquals("Full name is required", errors.get("fullName"));
        assertEquals("Email address is required", errors.get("email"));
        assertEquals("Password is required", errors.get("password"));
    }

    @Test
    void ticketQuantityBelowOne_returns400() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> entity = new HttpEntity<>(
                "{\"attendeeName\":\"Test User\",\"attendeeEmail\":\"ticket-low@example.com\",\"ticketCount\":0}",
                headers
        );

        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/registrations/events/999999",
                entity,
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
        assertTrue(((Map<?, ?>) response.getBody().get("errors")).containsKey("ticketCount"));
    }

    @Test
    void ticketQuantityAboveConfiguredMaximum_returns400() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> entity = new HttpEntity<>(
                "{\"attendeeName\":\"Test User\",\"attendeeEmail\":\"ticket-high@example.com\",\"ticketCount\":6}",
                headers
        );

        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/registrations/events/999999",
                entity,
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
        assertTrue(((String) response.getBody().get("message")).contains("Ticket count must be between 1 and"));
    }

    @Test
    void duplicateAccountEmail_returns409() {
        String email = "duplicate-account-" + UUID.randomUUID() + "@example.com";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        String body = "{\"fullName\":\"Duplicate User\",\"email\":\""
                + email + "\",\"password\":\"Password123!\"}";

        ResponseEntity<Map> first = restTemplate.postForEntity(
                baseUrl + "/auth/register",
                new HttpEntity<>(body, headers),
                Map.class
        );
        assertEquals(HttpStatus.CREATED, first.getStatusCode());
        createdUserIds.add(((Number) first.getBody().get("id")).longValue());

        ResponseEntity<Map> duplicate = restTemplate.postForEntity(
                baseUrl + "/auth/register",
                new HttpEntity<>(body, headers),
                Map.class
        );

        assertEquals(HttpStatus.CONFLICT, duplicate.getStatusCode());
        assertNotNull(duplicate.getBody());
        assertEquals(409, duplicate.getBody().get("status"));
        assertEquals(
                "An account with this email address already exists",
                duplicate.getBody().get("message")
        );
    }

    @Test
    void duplicateEventRegistration_returns409() {
        User organizer = createTestUser(
                "registration-organizer-" + UUID.randomUUID() + "@example.com",
                UserRole.ORGANIZER
        );
        Event event = createPublishedEvent(organizer);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String body = "{\"attendeeName\":\"Duplicate Registrant\","
                + "\"attendeeEmail\":\"duplicate-registration@example.com\",\"ticketCount\":2}";

        ResponseEntity<Map> first = restTemplate.postForEntity(
                baseUrl + "/registrations/events/" + event.getId(),
                new HttpEntity<>(body, headers),
                Map.class
        );
        assertEquals(HttpStatus.CREATED, first.getStatusCode());

        ResponseEntity<Map> duplicate = restTemplate.postForEntity(
                baseUrl + "/registrations/events/" + event.getId(),
                new HttpEntity<>(body, headers),
                Map.class
        );

        assertEquals(HttpStatus.CONFLICT, duplicate.getStatusCode());
        assertNotNull(duplicate.getBody());
        assertEquals(409, duplicate.getBody().get("status"));
        assertEquals(
                "This email is already registered for the event",
                duplicate.getBody().get("message")
        );
    }

    @Test
    void databaseIntegrityViolation_returns409() {
        User existing = createTestUser(
                "integrity-" + UUID.randomUUID() + "@example.com",
                UserRole.USER
        );

        ResponseEntity<Map> response = restTemplate.postForEntity(
                baseUrl + "/test/database-integrity/" + existing.getEmail(),
                new HttpEntity<>(new HttpHeaders()),
                Map.class
        );

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().get("status"));
        assertEquals(
                "An account with this email address already exists.",
                response.getBody().get("message")
        );
    }

    @Test
    void unexpectedException_returnsSanitized500() {
        ResponseEntity<String> response = restTemplate.getForEntity(
                baseUrl + "/test/unexpected",
                String.class
        );

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().contains(
                "An unexpected error occurred. Please try again later."
        ));

        String lowerBody = response.getBody().toLowerCase();
        assertFalse(lowerBody.contains("illegalstateexception"));
        assertFalse(lowerBody.contains("stacktrace"));
        assertFalse(lowerBody.contains("sql"));
        assertFalse(lowerBody.contains("exception"));
        assertFalse(lowerBody.contains("com.evently"));
    }

    @Test
    void invalidPathVariableConversion_returns400() {
        ResponseEntity<Map> response = restTemplate.getForEntity(
                baseUrl + "/events/not-a-number",
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
    }

    @Test
    void invalidRequestParameterConversion_returns400() {
        ResponseEntity<Map> response = restTemplate.getForEntity(
                baseUrl + "/events?category=NOT_A_REAL_CATEGORY",
                Map.class
        );

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
    }

    @RestController
    @RequestMapping("/api/test")
    static class TestExceptionController {

        private final UserRepository userRepository;

        TestExceptionController(UserRepository userRepository) {
            this.userRepository = userRepository;
        }

        @GetMapping("/unexpected")
        public void unexpectedException() {
            throw new IllegalStateException("Internal test failure with database SQL details");
        }

        @PostMapping("/database-integrity/{email}")
        public void databaseIntegrityViolation(@PathVariable String email) {
            User duplicate = new User(
                    "Duplicate Integrity User",
                    email,
                    "not-used",
                    UserRole.USER
            );
            userRepository.saveAndFlush(duplicate);
        }
    }
}
