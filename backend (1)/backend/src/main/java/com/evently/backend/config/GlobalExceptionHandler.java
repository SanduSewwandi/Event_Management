package com.evently.backend.config;

import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // ── 400: Validation ──────────────────────────────────────────────────────

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodArgumentNotValid(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(err ->
                fieldErrors.putIfAbsent(err.getField(), err.getDefaultMessage()));
        // Also add global (class-level) errors
        ex.getBindingResult().getGlobalErrors().forEach(err ->
                fieldErrors.putIfAbsent(err.getObjectName(), err.getDefaultMessage()));

        String firstMessage = fieldErrors.isEmpty()
                ? "Validation failed. Please check your input."
                : fieldErrors.values().iterator().next();

        log.debug("Validation failed: {}", fieldErrors);
        return ResponseEntity.badRequest()
                .body(ApiErrorResponse.of(400, firstMessage, fieldErrors));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleConstraintViolation(ConstraintViolationException ex) {
        Map<String, String> fieldErrors = ex.getConstraintViolations().stream()
                .collect(Collectors.toMap(
                        v -> {
                            String path = v.getPropertyPath().toString();
                            int dot = path.lastIndexOf('.');
                            return dot >= 0 ? path.substring(dot + 1) : path;
                        },
                        v -> v.getMessage(),
                        (a, b) -> a,
                        LinkedHashMap::new
                ));
        String firstMessage = fieldErrors.isEmpty()
                ? "Validation failed."
                : fieldErrors.values().iterator().next();
        log.debug("Constraint violation: {}", fieldErrors);
        return ResponseEntity.badRequest()
                .body(ApiErrorResponse.of(400, firstMessage, fieldErrors));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleHttpMessageNotReadable(HttpMessageNotReadableException ex) {
        log.debug("Malformed request body: {}", ex.getMessage());
        return ResponseEntity.badRequest()
                .body(ApiErrorResponse.of(400, "Request body is malformed or missing. Please check your JSON format."));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodArgumentTypeMismatch(MethodArgumentTypeMismatchException ex) {
        log.debug("Invalid conversion for parameter '{}': {}", ex.getName(), ex.getValue());
        return ResponseEntity.badRequest()
                .body(ApiErrorResponse.of(400, "Invalid value for request parameter '" + ex.getName() + "'."));
    }

    // ── 404: Not Found ────────────────────────────────────────────────────────

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<ApiErrorResponse> handleEntityNotFound(EntityNotFoundException ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "The requested resource was not found.";
        log.debug("Entity not found: {}", msg);
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiErrorResponse.of(404, msg));
    }

    // ── 409: Database Conflicts ────────────────────────────────────────────────

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException ex) {
        log.warn("Database constraint violation: {}", ex.getMostSpecificCause().getMessage());
        String msg = "A conflict occurred with existing data.";
        String causeMsg = ex.getMostSpecificCause().getMessage();
        if (causeMsg != null) {
            String lc = causeMsg.toLowerCase();
            if (lc.contains("uk_users_email") || lc.contains("users_email")) {
                msg = "An account with this email address already exists.";
            } else if (lc.contains("uk_registration_event_email") || (lc.contains("event_id") && lc.contains("attendee_email"))) {
                msg = "This email address is already registered for this event.";
            } else if (lc.contains("not-null") || lc.contains("not null")) {
                msg = "A required field is missing.";
            } else if (lc.contains("foreign key") || lc.contains("violates foreign key")) {
                msg = "The referenced resource does not exist.";
            }
        }
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiErrorResponse.of(409, msg));
    }

    // ── ResponseStatusException (401, 403, 404, 409 etc.) ────────────────────

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiErrorResponse> handleResponseStatusException(ResponseStatusException ex) {
        int code = ex.getStatusCode().value();
        String reason = ex.getReason() != null ? ex.getReason()
                : (HttpStatus.resolve(code) != null ? HttpStatus.resolve(code).getReasonPhrase() : "An error occurred.");
        if (code >= 500) {
            log.error("Server error via ResponseStatusException: {}", reason);
        } else {
            log.debug("ResponseStatusException [{}]: {}", code, reason);
        }
        return ResponseEntity.status(ex.getStatusCode())
                .body(ApiErrorResponse.of(code, reason));
    }

    // ── 500: Unexpected ────────────────────────────────────────────────────────

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(Exception ex) {
        log.error("Unhandled exception", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiErrorResponse.of(500, "An unexpected error occurred. Please try again later."));
    }
}
