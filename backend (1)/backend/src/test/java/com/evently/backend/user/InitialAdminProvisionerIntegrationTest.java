package com.evently.backend.user;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.report.ContentReport;
import com.evently.backend.report.ContentReportRepository;
import com.evently.backend.admin.PlatformAnnouncement;
import com.evently.backend.admin.PlatformAnnouncementRepository;
import com.evently.backend.admin.PlatformSetting;
import com.evently.backend.admin.PlatformSettingRepository;
import com.evently.backend.user.dto.AuthResponse;
import com.evently.backend.user.dto.LoginRequest;
import com.evently.backend.user.dto.RegisterRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "evently.initial-admin.email=",
                "evently.initial-admin.password="
        }
)
class InitialAdminProvisionerIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private InitialAdminProvisioner initialAdminProvisioner;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserSessionRepository userSessionRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private ContentReportRepository contentReportRepository;

    @Autowired
    private PlatformAnnouncementRepository announcementRepository;

    @Autowired
    private PlatformSettingRepository settingRepository;

    @Autowired
    private AuthService authService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final RestTemplate restTemplate = new RestTemplate();
    private final List<Long> createdUserIds = new ArrayList<>();
    private final List<Long> createdEventIds = new ArrayList<>();
    private final List<Long> createdRegistrationIds = new ArrayList<>();
    private final List<Long> createdReportIds = new ArrayList<>();
    private final List<Long> createdAnnouncementIds = new ArrayList<>();
    private String baseUrl;

    @BeforeEach
    void setUp() {
        baseUrl = "http://localhost:" + port + "/api";
        restTemplate.setErrorHandler(response -> false);
    }

    @AfterEach
    void tearDown() {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            for (Long registrationId : createdRegistrationIds) {
                jdbcTemplate.update("DELETE FROM registrations WHERE id = ?", registrationId);
            }
            for (Long reportId : createdReportIds) {
                jdbcTemplate.update("DELETE FROM content_reports WHERE id = ?", reportId);
            }
            for (Long announcementId : createdAnnouncementIds) {
                jdbcTemplate.update("DELETE FROM platform_announcements WHERE id = ?", announcementId);
            }
            for (Long eventId : createdEventIds) {
                jdbcTemplate.update("DELETE FROM events WHERE id = ?", eventId);
            }
            for (Long userId : createdUserIds) {
                jdbcTemplate.update(
                        "DELETE FROM admin_audit_logs WHERE admin_id = ?",
                        userId
                );
                userSessionRepository.deleteByUserId(userId);
                userRepository.deleteById(userId);
            }
            createdRegistrationIds.clear();
            createdReportIds.clear();
            createdAnnouncementIds.clear();
            createdEventIds.clear();
            createdUserIds.clear();
        });
    }

    @Test
    void provisionsAdminWithBcryptAndLeavesExistingAccountUntouchedOnRepeat() {
        String email = uniqueEmail();
        String initialPassword = uniquePassword();
        String laterPassword = uniquePassword();

        initialAdminProvisioner.provision(email, initialPassword);
        User created = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        createdUserIds.add(created.getId());

        assertEquals(UserRole.ADMIN, created.getRole());
        assertNotEquals(initialPassword, created.getPasswordHash());
        assertTrue(passwordEncoder.matches(initialPassword, created.getPasswordHash()));

        initialAdminProvisioner.provision(email, laterPassword);
        User afterRepeat = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(created.getId(), afterRepeat.getId());
        assertEquals(UserRole.ADMIN, afterRepeat.getRole());
        assertTrue(passwordEncoder.matches(initialPassword, afterRepeat.getPasswordHash()));
        assertFalse(passwordEncoder.matches(laterPassword, afterRepeat.getPasswordHash()));
    }

    @Test
    void oneTimeAdminPasswordResetMarkerCanOnlyBeClaimedOnce() {
        String markerKey = "reset-test-" + UUID.randomUUID();
        try {
            assertEquals(1, settingRepository.claimOneTimeReset(markerKey));
            assertEquals(0, settingRepository.claimOneTimeReset(markerKey));
        } finally {
            settingRepository.deleteById(markerKey);
        }
    }

    @Test
    void doesNotChangeAnExistingUsersRoleOrPassword() {
        String email = uniqueEmail();
        String existingPassword = uniquePassword();
        User existing = userRepository.save(new User(
                "Existing User",
                email,
                passwordEncoder.encode(existingPassword),
                UserRole.USER
        ));
        createdUserIds.add(existing.getId());
        String originalHash = existing.getPasswordHash();

        initialAdminProvisioner.provision(email, uniquePassword());

        User unchanged = userRepository.findById(existing.getId()).orElseThrow();
        assertEquals(UserRole.USER, unchanged.getRole());
        assertEquals(originalHash, unchanged.getPasswordHash());
    }

    @Test
    void provisionedAdminCanLogInAndAccessAdminEndpoints() {
        String email = uniqueEmail();
        String password = uniquePassword();
        initialAdminProvisioner.provision(email, password);
        User created = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        createdUserIds.add(created.getId());

        AuthResponse login = authService.login(new LoginRequest(email, password));
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(login.token());

        ResponseEntity<String> response = restTemplate.exchange(
                baseUrl + "/admin/users",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );

        assertEquals(UserRole.ADMIN, login.role());
        assertEquals(HttpStatus.OK, response.getStatusCode());
    }

    @Test
    void rejectsUnauthenticatedAndNonAdminRequestsToAdminEndpoints() {
        ResponseEntity<String> unauthenticated = restTemplate.getForEntity(
                baseUrl + "/admin/users",
                String.class
        );
        assertEquals(HttpStatus.UNAUTHORIZED, unauthenticated.getStatusCode());

        String email = uniqueEmail();
        String password = uniquePassword();
        User regularUser = userRepository.save(new User(
                "Regular User",
                email,
                passwordEncoder.encode(password),
                UserRole.USER
        ));
        createdUserIds.add(regularUser.getId());
        AuthResponse login = authService.login(new LoginRequest(email, password));

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(login.token());
        ResponseEntity<String> forbidden = restTemplate.exchange(
                baseUrl + "/admin/users",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );

        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
    }

    @Test
    void adminUserSearchIsPagedAndDoesNotExposeCredentials() {
        User admin = createUser(UserRole.ADMIN, "Admin " + UUID.randomUUID());
        String query = "search-" + UUID.randomUUID();
        createUser(UserRole.USER, query + "-first");
        createUser(UserRole.USER, query + "-second");
        AuthResponse login = authService.login(new LoginRequest(admin.getEmail(), "TestPassword123!"));

        ResponseEntity<String> response = restTemplate.exchange(
                baseUrl + "/admin/users?search=" + query + "&role=USER&active=true&page=0&size=1",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(login.token())),
                String.class
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().contains("\"totalElements\":2"));
        assertTrue(response.getBody().contains("\"numberOfElements\":1"));
        assertFalse(response.getBody().contains("passwordHash"));
        assertFalse(response.getBody().contains("\"token\""));
    }

    @Test
    void suspendingAnAccountRevokesItsExistingSessionAndWritesAuditLog() throws Exception {
        User admin = createUser(UserRole.ADMIN, "Admin " + UUID.randomUUID());
        User target = createUser(UserRole.USER, "Suspension target");
        AuthResponse adminLogin = authService.login(new LoginRequest(admin.getEmail(), "TestPassword123!"));
        AuthResponse targetLogin = authService.login(new LoginRequest(target.getEmail(), "TestPassword123!"));

        HttpResponse<String> suspension = patch(
                "/admin/users/" + target.getId() + "/status",
                adminLogin.token(),
                "{\"active\":false,\"reason\":\"Repeated policy violations\"}"
        );
        ResponseEntity<String> existingSession = restTemplate.exchange(
                baseUrl + "/auth/me",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(targetLogin.token())),
                String.class
        );
        ResponseEntity<String> audit = restTemplate.exchange(
                baseUrl + "/admin/audit-logs?page=0&size=10",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(adminLogin.token())),
                String.class
        );

        assertEquals(HttpStatus.OK.value(), suspension.statusCode());
        assertTrue(suspension.body().contains("\"active\":false"));
        assertEquals(HttpStatus.FORBIDDEN, existingSession.getStatusCode());
        assertEquals(HttpStatus.OK, audit.getStatusCode());
        assertTrue(audit.getBody().contains("USER_SUSPENDED"));
        assertTrue(audit.getBody().contains("Repeated policy violations"));
    }

    @Test
    void adminCannotChangeTheirOwnRoleOrSuspendTheirOwnAccount() throws Exception {
        User admin = createUser(UserRole.ADMIN, "Admin " + UUID.randomUUID());
        AuthResponse login = authService.login(new LoginRequest(admin.getEmail(), "TestPassword123!"));

        HttpResponse<String> roleChange = patch(
                "/admin/users/" + admin.getId() + "/role",
                login.token(),
                "{\"role\":\"USER\"}"
        );
        HttpResponse<String> suspension = patch(
                "/admin/users/" + admin.getId() + "/status",
                login.token(),
                "{\"active\":false,\"reason\":\"test\"}"
        );

        assertEquals(HttpStatus.CONFLICT.value(), roleChange.statusCode());
        assertEquals(HttpStatus.CONFLICT.value(), suspension.statusCode());
    }

    @Test
    void adminCanSearchPagedEventsAndRegistrationsAndAuditsModeration() throws Exception {
        User admin = createUser(UserRole.ADMIN, "Admin " + UUID.randomUUID());
        User organizer = createUser(UserRole.ORGANIZER, "Organizer " + UUID.randomUUID());
        String title = "AdminSearch" + UUID.randomUUID();

        Event event = new Event();
        event.setTitle(title);
        event.setDescription("Admin list test event");
        event.setStartDateTime(java.time.LocalDateTime.now().plusDays(10));
        event.setLocation("Test location");
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(100);
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(organizer);
        event = eventRepository.saveAndFlush(event);
        createdEventIds.add(event.getId());

        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setAttendeeName("Searchable Attendee");
        registration.setAttendeeEmail(uniqueEmail());
        registration.setTicketCount(2);
        registration.setStatus(RegistrationStatus.CONFIRMED);
        registration = registrationRepository.saveAndFlush(registration);
        createdRegistrationIds.add(registration.getId());

        AuthResponse login = authService.login(new LoginRequest(admin.getEmail(), "TestPassword123!"));
        HttpHeaders headers = bearerHeaders(login.token());
        ResponseEntity<String> events = restTemplate.exchange(
                baseUrl + "/admin/events?search=" + title + "&status=PUBLISHED&page=0&size=1",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );
        ResponseEntity<String> registrations = restTemplate.exchange(
                baseUrl + "/admin/registrations?search=Searchable&status=CONFIRMED&page=0&size=1",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );
        String from = java.time.LocalDate.now().minusDays(1).toString();
        String to = java.time.LocalDate.now().plusDays(1).toString();
        ResponseEntity<String> analytics = restTemplate.exchange(
                baseUrl + "/admin/analytics?from=" + from + "&to=" + to,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );
        ResponseEntity<String> csv = restTemplate.exchange(
                baseUrl + "/admin/analytics/export?from=" + from + "&to=" + to,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );
        HttpResponse<String> moderation = patch(
                "/admin/events/" + event.getId() + "/status",
                login.token(),
                "{\"status\":\"UNPUBLISHED\",\"reason\":\"Policy review\"}"
        );
        ResponseEntity<String> audit = restTemplate.exchange(
                baseUrl + "/admin/audit-logs?page=0&size=10",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                String.class
        );

        assertEquals(HttpStatus.OK, events.getStatusCode());
        assertTrue(events.getBody().contains(title));
        assertTrue(events.getBody().contains("\"totalElements\":1"));
        assertEquals(HttpStatus.OK, registrations.getStatusCode());
        assertTrue(registrations.getBody().contains("Searchable Attendee"));
        assertTrue(registrations.getBody().contains("\"ticketCount\":2"));
        assertEquals(HttpStatus.OK, analytics.getStatusCode());
        assertTrue(analytics.getBody().contains("registrationTrend"));
        assertEquals(HttpStatus.OK, csv.getStatusCode());
        assertTrue(csv.getBody().startsWith("section,day,name,count,registrations,tickets"));
        assertTrue(csv.getBody().contains("registration_trend"));
        assertEquals(HttpStatus.OK.value(), moderation.statusCode());
        assertTrue(moderation.body().contains("\"status\":\"UNPUBLISHED\""));
        assertTrue(audit.getBody().contains("EVENT_STATUS_CHANGED"));
        assertTrue(audit.getBody().contains("Policy review"));
    }

    @Test
    void nonAdminCannotAccessEventOrRegistrationAdminOperations() throws Exception {
        User user = createUser(UserRole.USER, "Regular User");
        AuthResponse login = authService.login(new LoginRequest(user.getEmail(), "TestPassword123!"));
        HttpHeaders headers = bearerHeaders(login.token());

        ResponseEntity<String> events = restTemplate.exchange(
                baseUrl + "/admin/events", HttpMethod.GET, new HttpEntity<>(headers), String.class
        );
        ResponseEntity<String> registrations = restTemplate.exchange(
                baseUrl + "/admin/registrations", HttpMethod.GET, new HttpEntity<>(headers), String.class
        );
        ResponseEntity<String> analytics = restTemplate.exchange(
                baseUrl + "/admin/analytics", HttpMethod.GET, new HttpEntity<>(headers), String.class
        );
        ResponseEntity<String> reports = restTemplate.exchange(
                baseUrl + "/admin/reports", HttpMethod.GET, new HttpEntity<>(headers), String.class
        );

        assertEquals(HttpStatus.FORBIDDEN, events.getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, registrations.getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, analytics.getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, reports.getStatusCode());

        User organizer = createUser(UserRole.ORGANIZER, "Regular Organizer");
        AuthResponse organizerLogin = authService.login(
                new LoginRequest(organizer.getEmail(), "TestPassword123!")
        );
        ResponseEntity<String> organizerDenied = restTemplate.exchange(
                baseUrl + "/admin/events",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(organizerLogin.token())),
                String.class
        );
        assertEquals(HttpStatus.FORBIDDEN, organizerDenied.getStatusCode());
    }

    @Test
    void usersCanSubmitReportsAndAdminsCanReviewThemWithAuditHistory() {
        User reporter = createUser(UserRole.USER, "Reporter");
        User organizer = createUser(UserRole.ORGANIZER, "Reported Organizer");
        User admin = createUser(UserRole.ADMIN, "Review Admin");
        AuthResponse reporterLogin = authService.login(
                new LoginRequest(reporter.getEmail(), "TestPassword123!")
        );
        HttpHeaders submitHeaders = bearerHeaders(reporterLogin.token());
        submitHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<String> created = restTemplate.exchange(
                baseUrl + "/reports",
                HttpMethod.POST,
                new HttpEntity<>(
                        "{\"targetType\":\"ORGANIZER\",\"targetId\":" + organizer.getId()
                                + ",\"reason\":\"Misleading event details\",\"details\":\"Please review this profile.\"}",
                        submitHeaders
                ),
                String.class
        );
        assertEquals(HttpStatus.CREATED, created.getStatusCode());
        assertNotNull(created.getBody());
        assertTrue(created.getBody().contains("\"status\":\"PENDING\""));
        assertTrue(created.getBody().contains("Reported Organizer"));
        ContentReport report = contentReportRepository.findAll().stream()
                .filter(item -> item.getReporter().getId().equals(reporter.getId()))
                .findFirst()
                .orElseThrow();
        createdReportIds.add(report.getId());

        AuthResponse adminLogin = authService.login(
                new LoginRequest(admin.getEmail(), "TestPassword123!")
        );
        HttpHeaders adminHeaders = bearerHeaders(adminLogin.token());
        adminHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<String> reportQueue = restTemplate.exchange(
                baseUrl + "/admin/reports?status=PENDING&search=Misleading&page=0&size=10",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(adminLogin.token())),
                String.class
        );
        ResponseEntity<String> review = restTemplate.exchange(
                baseUrl + "/admin/reports/" + report.getId() + "/review",
                HttpMethod.POST,
                new HttpEntity<>("{\"status\":\"ACTION_TAKEN\",\"notes\":\"Organizer account reviewed.\"}", adminHeaders),
                String.class
        );
        ResponseEntity<String> history = restTemplate.exchange(
                baseUrl + "/admin/audit-logs?page=0&size=10",
                HttpMethod.GET,
                new HttpEntity<>(bearerHeaders(adminLogin.token())),
                String.class
        );

        assertEquals(HttpStatus.OK, reportQueue.getStatusCode());
        assertTrue(reportQueue.getBody().contains("Reported Organizer"));
        assertEquals(HttpStatus.OK, review.getStatusCode());
        assertTrue(review.getBody().contains("\"status\":\"ACTION_TAKEN\""));
        assertFalse(userRepository.findById(organizer.getId()).orElseThrow().isActive());
        assertTrue(history.getBody().contains("REPORT_REVIEWED"));
        assertTrue(history.getBody().contains("USER_SUSPENDED"));
        assertTrue(history.getBody().contains("Organizer account reviewed."));
    }

    @Test
    void adminCanManagePlatformRulesCategoriesAndAnnouncements() throws Exception {
        User admin = createUser(UserRole.ADMIN, "Settings Admin");
        AuthResponse login = authService.login(new LoginRequest(admin.getEmail(), "TestPassword123!"));
        HttpHeaders headers = bearerHeaders(login.token());
        headers.setContentType(MediaType.APPLICATION_JSON);
        String maxTicketsKey = "registration.max-tickets";
        String categoryKey = "event-category.technology";
        PlatformSetting previousMax = settingRepository.findById(maxTicketsKey).orElse(null);
        PlatformSetting previousCategory = settingRepository.findById(categoryKey).orElse(null);
        try {
            HttpResponse<String> rule = put(
                    "/admin/settings/rules", login.token(), "{\"maxTicketsPerRegistration\":2}"
            );
            HttpResponse<String> category = put(
                    "/admin/settings/categories/TECHNOLOGY", login.token(), "{\"enabled\":false}"
            );
            Event event = new Event();
            event.setTitle("Configured ticket limit event");
            event.setDescription("Registration limit validation test.");
            event.setStartDateTime(java.time.LocalDateTime.now().plusDays(5));
            event.setLocation("Test location");
            event.setCategory(EventCategory.BUSINESS);
            event.setCapacity(10);
            event.setStatus(EventStatus.PUBLISHED);
            event = eventRepository.saveAndFlush(event);
            createdEventIds.add(event.getId());
            ResponseEntity<String> overLimitRegistration = restTemplate.postForEntity(
                    baseUrl + "/registrations/events/" + event.getId(),
                    new HttpEntity<>(
                            "{\"attendeeName\":\"Ticket Limit Test\",\"attendeeEmail\":\""
                                    + uniqueEmail() + "\",\"ticketCount\":3}",
                            headers
                    ),
                    String.class
            );
            ResponseEntity<String> announcement = restTemplate.exchange(
                    baseUrl + "/admin/settings/announcements",
                    HttpMethod.POST,
                    new HttpEntity<>("{\"message\":\"Scheduled maintenance\",\"enabled\":true}", headers),
                    String.class
            );
            ResponseEntity<String> publicInfo = restTemplate.getForEntity(
                    baseUrl + "/platform-info", String.class
            );
            ResponseEntity<String> publicAnnouncements = restTemplate.getForEntity(
                    baseUrl + "/announcements", String.class
            );
            PlatformAnnouncement saved = announcementRepository.findAllByOrderByCreatedAtDesc().stream()
                    .filter(item -> item.getMessage().equals("Scheduled maintenance"))
                    .findFirst()
                    .orElseThrow();
            createdAnnouncementIds.add(saved.getId());

            assertEquals(HttpStatus.OK.value(), rule.statusCode());
            assertEquals(HttpStatus.OK.value(), category.statusCode());
            assertEquals(HttpStatus.BAD_REQUEST, overLimitRegistration.getStatusCode());
            assertEquals(HttpStatus.OK, announcement.getStatusCode());
            assertTrue(publicInfo.getBody().contains("\"maxTicketsPerRegistration\":2"));
            assertFalse(publicInfo.getBody().contains("TECHNOLOGY"));
            assertTrue(publicAnnouncements.getBody().contains("Scheduled maintenance"));
        } finally {
            restoreSetting(maxTicketsKey, previousMax);
            restoreSetting(categoryKey, previousCategory);
        }
    }

    @Test
    void publicRegistrationAlwaysCreatesAUser() {
        String email = uniqueEmail();
        AuthResponse registration = authService.register(new RegisterRequest(
                "Registered User",
                email,
                uniquePassword()
        ));
        createdUserIds.add(registration.id());

        assertEquals(UserRole.USER, registration.role());
    }

    private String uniqueEmail() {
        return "initial-admin-" + UUID.randomUUID() + "@example.invalid";
    }

    private String uniquePassword() {
        return "A9!" + UUID.randomUUID().toString().replace("-", "");
    }

    private User createUser(String role, String fullName) {
        User user = userRepository.save(new User(
                fullName,
                uniqueEmail(),
                passwordEncoder.encode("TestPassword123!"),
                role
        ));
        createdUserIds.add(user.getId());
        return user;
    }

    private HttpHeaders bearerHeaders(String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return headers;
    }

    private HttpResponse<String> patch(String path, String token, String json) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(json))
                .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> put(String path, String token, String json) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json")
                .method("PUT", HttpRequest.BodyPublishers.ofString(json))
                .build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }

    private void restoreSetting(String key, PlatformSetting previous) {
        if (previous == null) {
            settingRepository.deleteById(key);
        } else {
            settingRepository.save(previous);
        }
    }
}
