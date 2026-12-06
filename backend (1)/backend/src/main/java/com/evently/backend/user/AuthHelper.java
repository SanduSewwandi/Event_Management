package com.evently.backend.user;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Component
public class AuthHelper {

    private final UserSessionRepository userSessionRepository;

    public AuthHelper(UserSessionRepository userSessionRepository) {
        this.userSessionRepository = userSessionRepository;
    }

    public Optional<User> getUserIfPresent(HttpServletRequest request) {
        String token = extractToken(request);
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        return userSessionRepository.findByToken(token)
                .filter(session -> !session.isExpired())
                .filter(session -> session.getUser().isActive())
                .map(UserSession::getUser);
    }

    public User requireUser(HttpServletRequest request) {
        String token = extractToken(request);
        if (token == null || token.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required. Please sign in to continue."
            );
        }

        UserSession session = userSessionRepository.findByToken(token)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid session token. Please sign in to continue."
                ));

        if (session.isExpired()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Your session has expired. Please sign in again."
            );
        }

        User user = session.getUser();
        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This account is suspended. Please contact support."
            );
        }
        return user;
    }

    public User requireOrganizerOrAdmin(HttpServletRequest request) {
        User user = requireUser(request);
        String role = user.getRole();
        if (!UserRole.ORGANIZER.equalsIgnoreCase(role) && !UserRole.ADMIN.equalsIgnoreCase(role)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. Event Organizer or Administrator privileges required."
            );
        }
        return user;
    }

    public User requireAdmin(HttpServletRequest request) {
        User user = requireUser(request);
        if (!UserRole.ADMIN.equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. Administrator privileges required."
            );
        }
        return user;
    }

    public String extractToken(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7).trim();
        }
        String customToken = request.getHeader("X-Auth-Token");
        if (customToken != null && !customToken.isBlank()) {
            return customToken.trim();
        }
        return null;
    }
}
