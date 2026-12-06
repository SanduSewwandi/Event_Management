package com.evently.backend.user;

import com.evently.backend.user.dto.AuthResponse;
import com.evently.backend.user.dto.LoginRequest;
import com.evently.backend.user.dto.RegisterRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final UserSessionRepository userSessionRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${evently.security.session-ttl-hours:24}")
    private int sessionTtlHours;

    public AuthService(UserRepository userRepository,
                       UserSessionRepository userSessionRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userSessionRepository = userSessionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String cleanEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email address already exists"
            );
        }

        String hashedPassword = passwordEncoder.encode(request.password());
        User user = new User(
                request.fullName().trim(),
                cleanEmail,
                hashedPassword,
                UserRole.USER
        );

        User savedUser = userRepository.save(user);

        String sessionToken = UUID.randomUUID().toString();
        LocalDateTime expiresAt = LocalDateTime.now().plusHours(sessionTtlHours > 0 ? sessionTtlHours : 24);
        userSessionRepository.save(new UserSession(sessionToken, savedUser, expiresAt));

        return new AuthResponse(
                savedUser.getId(),
                savedUser.getFullName(),
                savedUser.getEmail(),
                savedUser.getRole(),
                sessionToken,
                "Account created successfully"
        );
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String cleanEmail = request.email().trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid email or password"
                ));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email or password"
            );
        }
        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This account is suspended. Please contact support."
            );
        }

        String sessionToken = UUID.randomUUID().toString();
        LocalDateTime expiresAt = LocalDateTime.now().plusHours(sessionTtlHours > 0 ? sessionTtlHours : 24);
        userSessionRepository.save(new UserSession(sessionToken, user, expiresAt));

        return new AuthResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                sessionToken,
                "Signed in successfully"
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse getCurrentUser(User user, String token) {
        return new AuthResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                token,
                "User profile retrieved"
        );
    }

    @Transactional
    public void logout(String token) {
        if (token != null && !token.isBlank()) {
            userSessionRepository.deleteByToken(token);
        }
    }

    @Scheduled(cron = "${evently.security.session-cleanup-cron:0 0 * * * *}")
    @Transactional
    public int cleanupExpiredSessions() {
        LocalDateTime now = LocalDateTime.now();
        int deleted = userSessionRepository.deleteExpiredSessions(now);
        if (deleted > 0) {
            log.info("Cleaned up {} expired user sessions.", deleted);
        }
        return deleted;
    }
}
