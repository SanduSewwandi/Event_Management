package com.evently.backend.user;

import com.evently.backend.user.dto.AuthResponse;
import com.evently.backend.user.dto.LoginRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class SessionExpirationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserSessionRepository userSessionRepository;

    @Autowired
    private AuthService authService;

    @Autowired
    private AuthHelper authHelper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User testUser;
    private final String rawPassword = "SecurePassword2026!";
    private final List<String> createdTokens = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        testUser = userRepository.save(new User(
                "Session Test User " + suffix,
                "session_user_" + suffix + "@evently.com",
                passwordEncoder.encode(rawPassword),
                UserRole.USER
        ));
        createdUserIds.add(testUser.getId());
    }

    @AfterEach
    void tearDown() {
        for (String token : createdTokens) {
            try {
                userSessionRepository.deleteByToken(token);
            } catch (Exception ignored) {
            }
        }
        createdTokens.clear();

        for (Long userId : createdUserIds) {
            try {
                userSessionRepository.deleteByUserId(userId);
                userRepository.deleteById(userId);
            } catch (Exception ignored) {
            }
        }
        createdUserIds.clear();
    }

    @Test
    void testSessionCreationWithExpirationTimestamp() {
        LoginRequest request = new LoginRequest(testUser.getEmail(), rawPassword);
        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertNotNull(response.token());
        createdTokens.add(response.token());

        UserSession session = userSessionRepository.findByToken(response.token()).orElse(null);
        assertNotNull(session, "Session must be stored in database");
        assertEquals(testUser.getId(), session.getUser().getId());
        assertNotNull(session.getCreatedAt());
        assertNotNull(session.getExpiresAt());

        // Default TTL is 24 hours
        assertTrue(session.getExpiresAt().isAfter(LocalDateTime.now().plusHours(23)),
                "Session expiresAt should be approximately 24 hours in the future");
        assertFalse(session.isExpired(), "Newly created session must not be expired");
    }

    @Test
    void testValidTokenAccess() {
        LoginRequest request = new LoginRequest(testUser.getEmail(), rawPassword);
        AuthResponse response = authService.login(request);
        createdTokens.add(response.token());

        MockHttpServletRequest mockRequest = new MockHttpServletRequest();
        mockRequest.addHeader("Authorization", "Bearer " + response.token());

        // Test requireUser
        User resolved = authHelper.requireUser(mockRequest);
        assertNotNull(resolved);
        assertEquals(testUser.getId(), resolved.getId());

        // Test getUserIfPresent
        assertTrue(authHelper.getUserIfPresent(mockRequest).isPresent());
    }

    @Test
    void testExpiredTokenRejection() {
        String expiredToken = UUID.randomUUID().toString();
        createdTokens.add(expiredToken);

        // Explicitly create an expired session in DB (expired 2 hours ago)
        LocalDateTime expiredTime = LocalDateTime.now().minusHours(2);
        UserSession expiredSession = new UserSession(expiredToken, testUser, expiredTime);
        userSessionRepository.save(expiredSession);

        MockHttpServletRequest mockRequest = new MockHttpServletRequest();
        mockRequest.addHeader("Authorization", "Bearer " + expiredToken);

        // getUserIfPresent must filter out expired sessions
        assertTrue(authHelper.getUserIfPresent(mockRequest).isEmpty(),
                "getUserIfPresent must return empty for expired token");

        // requireUser must throw 401 Unauthorized with meaningful session-expired message
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                authHelper.requireUser(mockRequest)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatusCode());
        assertTrue(ex.getReason().toLowerCase().contains("session has expired"),
                "Error message must indicate that session has expired, was: " + ex.getReason());
    }

    @Test
    void testScheduledCleanupOnlyDeletesExpiredSessions() {
        String expiredToken1 = UUID.randomUUID().toString();
        String expiredToken2 = UUID.randomUUID().toString();
        String activeToken = UUID.randomUUID().toString();

        createdTokens.add(expiredToken1);
        createdTokens.add(expiredToken2);
        createdTokens.add(activeToken);

        // Save 2 expired sessions
        userSessionRepository.save(new UserSession(expiredToken1, testUser, LocalDateTime.now().minusHours(5)));
        userSessionRepository.save(new UserSession(expiredToken2, testUser, LocalDateTime.now().minusMinutes(30)));

        // Save 1 active session (expires in 20 hours)
        userSessionRepository.save(new UserSession(activeToken, testUser, LocalDateTime.now().plusHours(20)));

        // Run scheduled cleanup
        int deleted = authService.cleanupExpiredSessions();
        assertTrue(deleted >= 2, "At least the 2 expired sessions must be deleted");

        // Expired sessions must be gone
        assertTrue(userSessionRepository.findByToken(expiredToken1).isEmpty(), "Expired session 1 must be purged");
        assertTrue(userSessionRepository.findByToken(expiredToken2).isEmpty(), "Expired session 2 must be purged");

        // Active session must remain intact
        assertTrue(userSessionRepository.findByToken(activeToken).isPresent(), "Active session must remain intact");
        assertFalse(userSessionRepository.findByToken(activeToken).get().isExpired());
    }

    @Test
    void testLogoutInvalidatesSessionImmediately() {
        LoginRequest request = new LoginRequest(testUser.getEmail(), rawPassword);
        AuthResponse response = authService.login(request);
        String token = response.token();
        createdTokens.add(token);

        assertTrue(userSessionRepository.findByToken(token).isPresent(), "Session must exist before logout");

        // Logout
        authService.logout(token);

        // Session must be purged immediately
        assertTrue(userSessionRepository.findByToken(token).isEmpty(), "Session must be deleted immediately upon logout");

        MockHttpServletRequest mockRequest = new MockHttpServletRequest();
        mockRequest.addHeader("Authorization", "Bearer " + token);

        assertThrows(ResponseStatusException.class, () ->
                authHelper.requireUser(mockRequest)
        );
    }

    @Test
    void testNewLoginCreatesValidSessionAfterExpiration() {
        // Step 1: Create an expired session
        String expiredToken = UUID.randomUUID().toString();
        createdTokens.add(expiredToken);
        userSessionRepository.save(new UserSession(expiredToken, testUser, LocalDateTime.now().minusHours(1)));

        MockHttpServletRequest expiredReq = new MockHttpServletRequest();
        expiredReq.addHeader("Authorization", "Bearer " + expiredToken);
        assertThrows(ResponseStatusException.class, () -> authHelper.requireUser(expiredReq));

        // Step 2: User logs in again
        LoginRequest request = new LoginRequest(testUser.getEmail(), rawPassword);
        AuthResponse newLoginResponse = authService.login(request);
        assertNotNull(newLoginResponse.token());
        createdTokens.add(newLoginResponse.token());

        // Step 3: Verify new session works and is valid
        MockHttpServletRequest newReq = new MockHttpServletRequest();
        newReq.addHeader("Authorization", "Bearer " + newLoginResponse.token());

        User resolved = authHelper.requireUser(newReq);
        assertEquals(testUser.getId(), resolved.getId());

        UserSession newSession = userSessionRepository.findByToken(newLoginResponse.token()).orElseThrow();
        assertFalse(newSession.isExpired());
        assertTrue(newSession.getExpiresAt().isAfter(LocalDateTime.now().plusHours(23)));
    }
}
