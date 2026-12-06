package com.evently.backend.registration;

import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationClaimVerificationRequest;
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
            @Valid @RequestBody RegistrationRequest registrationRequest,
            HttpServletRequest request) {
        String token = authHelper.extractToken(request);
        User attendeeUser = token == null ? null : authHelper.requireUser(request);
        return registrationService.register(eventId, registrationRequest, attendeeUser);
    }

    @GetMapping("/my-registrations")
    public List<RegistrationResponse> getMyRegistrations(HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return registrationService.getByAttendeeUser(user);
    }

    @GetMapping
    public List<RegistrationResponse> getAll(HttpServletRequest request) {
        User user = authHelper.requireOrganizerOrAdmin(request);
        return registrationService.getAll(user);
    }

    @GetMapping("/{id}")
    public RegistrationResponse getById(
            @PathVariable Long id,
            HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return registrationService.getById(id, user);
    }

    @PatchMapping("/{id}/cancel")
    public RegistrationResponse cancel(
            @PathVariable Long id,
            HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return registrationService.cancel(id, user);
    }

    @PostMapping("/{id}/claim")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void requestGuestRegistrationClaim(
            @PathVariable Long id,
            HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        registrationService.requestGuestRegistrationClaim(id, user);
    }

    @PostMapping("/claim/verify")
    public RegistrationResponse claimGuestRegistration(
            @Valid @RequestBody RegistrationClaimVerificationRequest claimRequest,
            HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return registrationService.claimGuestRegistration(claimRequest.token(), user);
    }
}
