package com.evently.backend.registration;

import com.evently.backend.admin.PlatformSettingsService;
import com.evently.backend.event.Event;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.ticket.EventTicketService;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class RegistrationService {

    private final RegistrationRepository registrationRepository;
    private final RegistrationClaimTokenRepository claimTokenRepository;
    private final RegistrationClaimEmailSender claimEmailSender;
    private final EventRepository eventRepository;
    private final PlatformSettingsService platformSettingsService;
    private final EventTicketService ticketService;
    private final SecureRandom secureRandom = new SecureRandom();
    private final int claimTokenTtlMinutes;

    public RegistrationService(
            RegistrationRepository registrationRepository,
            RegistrationClaimTokenRepository claimTokenRepository,
            RegistrationClaimEmailSender claimEmailSender,
            EventRepository eventRepository,
            PlatformSettingsService platformSettingsService,
            EventTicketService ticketService,
            @Value("${evently.registration-claim.token-ttl-minutes:15}") int claimTokenTtlMinutes) {
        this.registrationRepository = registrationRepository;
        this.claimTokenRepository = claimTokenRepository;
        this.claimEmailSender = claimEmailSender;
        this.eventRepository = eventRepository;
        this.platformSettingsService = platformSettingsService;
        this.ticketService = ticketService;
        this.claimTokenTtlMinutes = claimTokenTtlMinutes > 0 ? claimTokenTtlMinutes : 15;
    }

    @Transactional
    public RegistrationResponse register(
            Long eventId,
            RegistrationRequest request) {
        return register(eventId, request, null);
    }

    @Transactional
    public RegistrationResponse register(
            Long eventId,
            RegistrationRequest request,
            User attendeeUser) {

        int requestedTickets = request.ticketCount() != null ? request.ticketCount() : 1;
        int maxTickets = platformSettingsService.getMaxTicketsPerRegistration();
        if (requestedTickets < 1 || requestedTickets > maxTickets) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ticket count must be between 1 and " + maxTickets
            );
        }

        Event event = eventRepository.findByIdWithLock(eventId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Event not found"
                ));

        if (event.getStatus() != null && event.getStatus() != EventStatus.PUBLISHED) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This event is not currently accepting registrations"
            );
        }

        if (event.getTicketPrice() != null && event.getTicketPrice().signum() > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Paid events must be registered through the online checkout."
            );
        }

        String email = request.attendeeEmail()
                .trim()
                .toLowerCase(Locale.ROOT);

        var existing = registrationRepository
                .findByEventIdAndAttendeeEmailIgnoreCase(
                        eventId, email
                );

        if (existing.isPresent()) {
            Registration registration = existing.get();

            if (registration.getStatus() == RegistrationStatus.CONFIRMED) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This email is already registered for the event"
                );
            }
            if (registration.getStatus() != RegistrationStatus.CANCELLED) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This email already has an active registration for the event."
                );
            }

            User registrationOwner = registration.getAttendeeUser();
            if (registrationOwner == null) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "A cancelled guest registration must be claimed by email verification before it can be reactivated."
                );
            }
            if (attendeeUser == null
                    || !registrationOwner.getId().equals(attendeeUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You can only reactivate registrations linked to your account."
                );
            }

            // Allow a cancelled registration to be reactivated if capacity allows
            checkAvailability(eventId, event.getCapacity(), requestedTickets);

            registration.setStatus(RegistrationStatus.CONFIRMED);
            registration.setAttendeeName(request.attendeeName().trim());
            registration.setAttendeeEmail(email);
            registration.setTicketCount(requestedTickets);
            registration.setReservationExpiresAt(null);

            Registration saved = registrationRepository.save(registration);
            ticketService.replaceTicketsForReactivation(saved);
            return RegistrationResponse.fromEntity(
                    saved
            );
        }

        checkAvailability(eventId, event.getCapacity(), requestedTickets);

        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setAttendeeUser(attendeeUser);
        registration.setAttendeeName(request.attendeeName().trim());
        registration.setAttendeeEmail(email);
        registration.setTicketCount(requestedTickets);
        registration.setStatus(RegistrationStatus.CONFIRMED);
        registration.setReservationExpiresAt(null);

        Registration saved = registrationRepository.save(registration);
        ticketService.issueTicketsForConfirmation(saved);
        return RegistrationResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getAll(User requester) {
        if (requester == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required. Please sign in to continue."
            );
        }

        List<Registration> registrations;
        if (UserRole.ADMIN.equalsIgnoreCase(requester.getRole())) {
            registrations = registrationRepository.findAllByOrderByRegisteredAtDesc();
        } else if (UserRole.ORGANIZER.equalsIgnoreCase(requester.getRole())
                && requester.getId() != null) {
            registrations = registrationRepository
                    .findByOrganizerIdOrderByRegisteredAtDesc(requester.getId());
        } else {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. Event Organizer or Administrator privileges required."
            );
        }

        return registrations
                .stream()
                .map(RegistrationResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getByAttendeeUser(User attendeeUser) {
        return registrationRepository
                .findByAttendeeUserIdOrderByRegisteredAtDesc(attendeeUser.getId())
                .stream()
                .map(RegistrationResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public RegistrationResponse getById(Long id, User requester) {
        if (requester == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required. Please sign in to continue."
            );
        }

        Registration registration = findRegistration(id);
        String role = requester.getRole();
        boolean isAdmin = UserRole.ADMIN.equalsIgnoreCase(role);
        boolean isAttendee = (UserRole.USER.equalsIgnoreCase(role)
                || UserRole.ORGANIZER.equalsIgnoreCase(role))
                && registration.getAttendeeUser() != null
                && registration.getAttendeeUser().getId().equals(requester.getId());
        boolean isEventOrganizer = UserRole.ORGANIZER.equalsIgnoreCase(role)
                && registration.getEvent() != null
                && registration.getEvent().getOrganizer() != null
                && registration.getEvent().getOrganizer().getId().equals(requester.getId());

        if (!isAdmin && !isAttendee && !isEventOrganizer) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. You can only view your own registrations or registrations for your events."
            );
        }

        return RegistrationResponse.fromEntity(registration);
    }

    @Transactional
    public RegistrationResponse cancel(Long id, User currentUser) {
        if (currentUser == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required. Please sign in to continue."
            );
        }

        Registration registration = registrationRepository.findByIdWithLock(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found"));
        String role = currentUser.getRole();
        boolean isOwnerAttendee = (UserRole.USER.equalsIgnoreCase(role)
                || UserRole.ORGANIZER.equalsIgnoreCase(role))
                && registration.getAttendeeUser() != null
                && registration.getAttendeeUser().getId().equals(currentUser.getId());
        boolean isAdmin = UserRole.ADMIN.equalsIgnoreCase(role);

        if (!isOwnerAttendee && !isAdmin) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied. You can only cancel your own registrations."
            );
        }

        if (registration.getStatus() == RegistrationStatus.CANCELLED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Registration is already cancelled"
            );
        }

        registration.setStatus(RegistrationStatus.CANCELLED);
        ticketService.voidTicketsForCancellation(registration);

        return RegistrationResponse.fromEntity(
                registrationRepository.save(registration)
        );
    }

    @Transactional
    public void requestGuestRegistrationClaim(Long registrationId, User requester) {
        requireUser(requester);
        if (!UserRole.USER.equalsIgnoreCase(requester.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only user accounts can claim guest registrations."
            );
        }

        Optional<Registration> registrationResult = registrationRepository.findByIdWithLock(registrationId);
        if (registrationResult.isEmpty()) {
            return;
        }

        Registration registration = registrationResult.get();
        if (registration.getAttendeeUser() != null
                || !sameEmail(registration.getAttendeeEmail(), requester.getEmail())) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        if (claimTokenRepository.existsByRegistration_IdAndClaimant_IdAndExpiresAtAfter(
                registrationId, requester.getId(), now)) {
            return;
        }

        String token = generateClaimToken();
        claimTokenRepository.deleteByRegistration_Id(registrationId);
        claimTokenRepository.save(new RegistrationClaimToken(
                registration,
                requester,
                hashClaimToken(token),
                now.plusMinutes(claimTokenTtlMinutes)
        ));
        claimEmailSender.sendClaimToken(registration.getAttendeeEmail(), token);
    }

    @Transactional
    public RegistrationResponse claimGuestRegistration(String token, User requester) {
        requireUser(requester);
        if (!UserRole.USER.equalsIgnoreCase(requester.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only user accounts can claim guest registrations."
            );
        }
        if (token == null || token.isBlank()) {
            throw invalidClaimToken();
        }

        String tokenHash = hashClaimToken(token);
        RegistrationClaimToken initialClaimToken = claimTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(this::invalidClaimToken);
        Registration registration = registrationRepository
                .findByIdWithLock(initialClaimToken.getRegistration().getId())
                .orElseThrow(this::invalidClaimToken);
        RegistrationClaimToken claimToken = claimTokenRepository.findByTokenHashForUpdate(tokenHash)
                .orElseThrow(this::invalidClaimToken);

        if (!claimToken.getExpiresAt().isAfter(LocalDateTime.now())
                || !claimToken.getClaimant().getId().equals(requester.getId())
                || !claimToken.getRegistration().getId().equals(registration.getId())) {
            throw invalidClaimToken();
        }

        if (registration.getAttendeeUser() != null
                || !sameEmail(registration.getAttendeeEmail(), requester.getEmail())) {
            throw invalidClaimToken();
        }

        registration.setAttendeeUser(requester);
        Registration saved = registrationRepository.save(registration);
        claimTokenRepository.deleteByRegistration_Id(registration.getId());
        return RegistrationResponse.fromEntity(saved);
    }

    @Scheduled(cron = "${evently.registration-claim.cleanup-cron:0 */15 * * * *}")
    @Transactional
    public int cleanupExpiredClaimTokens() {
        return claimTokenRepository.deleteExpiredBefore(LocalDateTime.now());
    }

    private boolean sameEmail(String first, String second) {
        return first != null
                && second != null
                && first.trim().equalsIgnoreCase(second.trim());
    }

    private void requireUser(User requester) {
        if (requester == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required. Please sign in to continue."
            );
        }
    }

    private String generateClaimToken() {
        byte[] tokenBytes = new byte[32];
        secureRandom.nextBytes(tokenBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
    }

    private String hashClaimToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable", e);
        }
    }

    private ResponseStatusException invalidClaimToken() {
        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "The registration claim token is invalid or expired."
        );
    }

    private void checkAvailability(Long eventId, Integer capacity, int requestedTickets) {
        if (capacity == null || capacity <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This event is not accepting registrations"
            );
        }

        long currentlyBooked = registrationRepository.sumActiveSeatsByEventId(
                eventId,
                LocalDateTime.now()
        );

        long availableSeats = capacity - currentlyBooked;

        if (availableSeats <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This event is fully booked"
            );
        }

        if (requestedTickets > availableSeats) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Not enough seats available. Remaining seats: " + availableSeats + ", requested: " + requestedTickets
            );
        }
    }

    private Registration findRegistration(Long id) {
        return registrationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Registration not found"
                ));
    }
}
