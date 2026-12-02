package com.evently.backend.registration;

import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/registrations")
@CrossOrigin(origins = "http://localhost:4200")
public class RegistrationController {

    private final RegistrationService registrationService;
    private final AuthHelper authHelper;

    public RegistrationController(
            RegistrationService registrationService,
            AuthHelper authHelper) {
        this.registrationService = registrationService;
        this.authHelper = authHelper;
    }

    @PostMapping("/events/{eventId}")
    @ResponseStatus(HttpStatus.CREATED)
    public RegistrationResponse register(
            @PathVariable Long eventId,
            @Valid @RequestBody RegistrationRequest request) {
        return registrationService.register(eventId, request);
    }

    @GetMapping("/my-registrations")
    public List<RegistrationResponse> getMyRegistrations(HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return registrationService.getByAttendeeEmail(user.getEmail());
    }

    @GetMapping
    public List<RegistrationResponse> getAll(HttpServletRequest request) {
        authHelper.requireOrganizerOrAdmin(request);
        return registrationService.getAll();
    }

    @GetMapping("/{id}")
    public RegistrationResponse getById(@PathVariable Long id) {
        return registrationService.getById(id);
    }

    @PatchMapping("/{id}/cancel")
    public RegistrationResponse cancel(
            @PathVariable Long id,
            HttpServletRequest request) {
        User user = authHelper.getUserIfPresent(request).orElse(null);
        return registrationService.cancel(id, user);
    }
}
