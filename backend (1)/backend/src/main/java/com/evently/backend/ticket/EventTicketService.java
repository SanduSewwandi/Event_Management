package com.evently.backend.ticket;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventService;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.ticket.dto.*;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class EventTicketService {

    private final EventTicketRepository ticketRepository;
    private final RegistrationRepository registrationRepository;
    private final EventService eventService;
    private final TicketTokenCryptography tokenCryptography;
    private final UserRepository userRepository;

    public EventTicketService(
            EventTicketRepository ticketRepository,
            RegistrationRepository registrationRepository,
            EventService eventService,
            TicketTokenCryptography tokenCryptography,
            UserRepository userRepository) {
        this.ticketRepository = ticketRepository;
        this.registrationRepository = registrationRepository;
        this.eventService = eventService;
        this.tokenCryptography = tokenCryptography;
        this.userRepository = userRepository;
    }

    @Transactional
    public int issueTicketsForConfirmation(Registration registration) {
        Registration lockedRegistration = registrationRepository.findByIdWithLock(registration.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found."));
        if (lockedRegistration.getStatus() != RegistrationStatus.CONFIRMED) {
            return 0;
        }
        long activeTicketCount = ticketRepository.countByRegistrationAndStatus(
                lockedRegistration.getId(),
                EventTicketStatus.ACTIVE
        );
        long checkedInTicketCount = ticketRepository.countByRegistrationAndStatus(
                lockedRegistration.getId(),
                EventTicketStatus.CHECKED_IN
        );
        int ticketsToIssue = Math.max(
                0,
                lockedRegistration.getTicketCount() - (int) (activeTicketCount + checkedInTicketCount)
        );
        saveTickets(lockedRegistration, ticketsToIssue);
        return ticketsToIssue;
    }

    @Transactional
    public void replaceTicketsForReactivation(Registration registration) {
        voidTickets(registration);
        saveTickets(registration, registration.getTicketCount());
    }

    @Transactional
    public void voidTicketsForCancellation(Registration registration) {
        voidTickets(registration);
    }

    @Transactional
    public List<EventTicketResponse> getMyTickets(User user) {
        requireTicketOwner(user);
        return ticketRepository.findByRegistration_AttendeeUser_IdOrderByIssuedAtDesc(user.getId())
                .stream()
                .map(ticket -> {
                    expireTicketIfRequired(ticket);
                    return EventTicketResponse.fromEntity(
                            ticket,
                            tokenCryptography.decrypt(ticket.getTicketTokenCiphertext())
                    );
                })
                .toList();
    }

    @Transactional
    public EventTicketResponse getMyTicket(Long ticketId, User user) {
        requireTicketOwner(user);
        EventTicket ticket = ticketRepository
                .findByIdAndRegistration_AttendeeUser_Id(ticketId, user.getId())
                .orElseThrow(this::notFoundTicket);
        expireTicketIfRequired(ticket);
        return EventTicketResponse.fromEntity(
                ticket,
                tokenCryptography.decrypt(ticket.getTicketTokenCiphertext())
        );
    }

    @Transactional(readOnly = true)
    public CheckInResponse verifyTicket(Long eventId, String token, User organizerOrAdmin) {
        Event event = eventService.findAndVerifyOwnership(organizerOrAdmin, eventId);
        String normalizedToken = token == null ? "" : token.trim();
        if (normalizedToken.isEmpty() || normalizedToken.length() > 128) {
            throw notFoundTicket();
        }

        String tokenHash = tokenCryptography.hash(normalizedToken);
        EventTicketRepository.TicketLookup tokenMatch = ticketRepository.findLookupByTokenHash(tokenHash)
                .orElseThrow(this::notFoundTicket);

        if (!eventId.equals(tokenMatch.getEventId())) {
            return new CheckInResponse(
                    tokenMatch.getId(),
                    event.getTitle(),
                    null,
                    EventTicketStatus.VOID,
                    false,
                    "This ticket belongs to a different event.",
                    null
            );
        }

        EventTicket ticket = ticketRepository.findById(tokenMatch.getId())
                .filter(found -> found.getTicketTokenHash().equals(tokenHash))
                .orElseThrow(this::notFoundTicket);
        Registration registration = ticket.getRegistration();

        if (registration == null || registration.getStatus() != RegistrationStatus.CONFIRMED
                || ticket.getStatus() == EventTicketStatus.VOID) {
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    registration != null ? registration.getAttendeeName() : null,
                    EventTicketStatus.VOID,
                    false,
                    "This ticket has been cancelled and is not valid.",
                    null
            );
        }

        if (isExpired(event) || ticket.getStatus() == EventTicketStatus.EXPIRED) {
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    registration.getAttendeeName(),
                    EventTicketStatus.EXPIRED,
                    false,
                    "This event ticket has expired.",
                    null
            );
        }

        if (ticket.getStatus() == EventTicketStatus.CHECKED_IN) {
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    registration.getAttendeeName(),
                    EventTicketStatus.CHECKED_IN,
                    false,
                    "This ticket has already been checked in.",
                    ticket.getCheckedInAt()
            );
        }

        return new CheckInResponse(
                ticket.getId(),
                event.getTitle(),
                registration.getAttendeeName(),
                EventTicketStatus.ACTIVE,
                true,
                "Valid ticket. Ready for check-in.",
                null
        );
    }

    @Transactional
    public CheckInResponse checkIn(Long eventId, String token, User organizerOrAdmin) {
        Event event = eventService.findAndVerifyOwnership(organizerOrAdmin, eventId);
        String normalizedToken = token == null ? "" : token.trim();
        if (normalizedToken.isEmpty() || normalizedToken.length() > 128) {
            throw notFoundTicket();
        }

        String tokenHash = tokenCryptography.hash(normalizedToken);
        EventTicketRepository.TicketLookup tokenMatch = ticketRepository.findLookupByTokenHash(tokenHash)
                .orElseThrow(this::notFoundTicket);
        if (!eventId.equals(tokenMatch.getEventId())) {
            throw notFoundTicket();
        }

        Registration registration = registrationRepository
                .findByIdWithLock(tokenMatch.getRegistrationId())
                .orElseThrow(this::notFoundTicket);
        EventTicket ticket = ticketRepository.findByIdWithLock(tokenMatch.getId())
                .filter(found -> found.getTicketTokenHash().equals(tokenHash))
                .orElseThrow(this::notFoundTicket);

        if (!eventId.equals(ticket.getEvent().getId())) {
            throw notFoundTicket();
        }

        if (registration.getStatus() != RegistrationStatus.CONFIRMED) {
            ticket.setStatus(EventTicketStatus.VOID);
            ticketRepository.save(ticket);
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    null,
                    EventTicketStatus.VOID,
                    false,
                    "This ticket is not valid for an active registration.",
                    null
            );
        }

        if (isExpired(event)) {
            ticket.setStatus(EventTicketStatus.EXPIRED);
            ticketRepository.save(ticket);
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    null,
                    EventTicketStatus.EXPIRED,
                    false,
                    "This event ticket has expired.",
                    null
            );
        }

        if (ticket.getStatus() == EventTicketStatus.CHECKED_IN) {
            return new CheckInResponse(
                    ticket.getId(),
                    event.getTitle(),
                    registration.getAttendeeName(),
                    ticket.getStatus(),
                    false,
                    "This ticket has already been checked in.",
                    ticket.getCheckedInAt()
            );
        }
        if (ticket.getStatus() != EventTicketStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This event ticket is no longer valid.");
        }

        ticket.setStatus(EventTicketStatus.CHECKED_IN);
        ticket.setCheckedInAt(LocalDateTime.now());
        ticket.setCheckedInBy(userRepository.getReferenceById(organizerOrAdmin.getId()));
        ticketRepository.save(ticket);

        return new CheckInResponse(
                ticket.getId(),
                event.getTitle(),
                registration.getAttendeeName(),
                ticket.getStatus(),
                true,
                "Ticket checked in successfully.",
                ticket.getCheckedInAt()
        );
    }

    @Transactional(readOnly = true)
    public List<CheckedInTicketResponse> getCheckIns(Long eventId, User organizerOrAdmin) {
        eventService.findAndVerifyOwnership(organizerOrAdmin, eventId);
        return ticketRepository
                .findByEvent_IdAndStatusOrderByCheckedInAtDesc(eventId, EventTicketStatus.CHECKED_IN)
                .stream()
                .map(CheckedInTicketResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public CheckInSummaryResponse getCheckInSummary(Long eventId, User organizerOrAdmin) {
        eventService.findAndVerifyOwnership(organizerOrAdmin, eventId);
        long checkedIn = ticketRepository.countByEvent_IdAndStatus(
                eventId,
                EventTicketStatus.CHECKED_IN
        );
        long remaining = ticketRepository.countByEvent_IdAndStatus(
                eventId,
                EventTicketStatus.ACTIVE
        );
        return new CheckInSummaryResponse(checkedIn + remaining, checkedIn, remaining);
    }

    @Transactional
    public TicketBackfillResponse backfillConfirmedRegistrations() {
        List<Registration> registrations = registrationRepository.findAllByStatus(RegistrationStatus.CONFIRMED);
        int processed = 0;
        int issued = 0;
        for (Registration registration : registrations) {
            if (!isExpired(registration.getEvent())) {
                processed++;
                issued += issueTicketsForConfirmation(registration);
            }
        }
        return new TicketBackfillResponse(processed, issued);
    }

    private void saveTickets(Registration registration, int count) {
        if (count < 1) {
            return;
        }
        Event event = registration.getEvent();
        List<EventTicket> tickets = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            String token = tokenCryptography.generateToken();
            tickets.add(new EventTicket(
                    registration,
                    event,
                    tokenCryptography.hash(token),
                    tokenCryptography.encrypt(token)
            ));
        }
        ticketRepository.saveAll(tickets);
    }

    private void voidTickets(Registration registration) {
        List<EventTicket> tickets = ticketRepository.findByRegistration_Id(registration.getId());
        for (EventTicket ticket : tickets) {
            if (ticket.getStatus() != EventTicketStatus.VOID
                    && ticket.getStatus() != EventTicketStatus.EXPIRED) {
                ticket.setStatus(EventTicketStatus.VOID);
                ticket.setCheckedInBy(null);
                ticket.setCheckedInAt(null);
            }
        }
        ticketRepository.saveAll(tickets);
    }

    private boolean isExpired(Event event) {
        return event.getEndDateTime() != null
                && event.getEndDateTime().isBefore(LocalDateTime.now());
    }

    private void expireTicketIfRequired(EventTicket ticket) {
        if (ticket.getStatus() == EventTicketStatus.ACTIVE && isExpired(ticket.getEvent())) {
            ticket.setStatus(EventTicketStatus.EXPIRED);
            ticketRepository.save(ticket);
        }
    }

    private void requireTicketOwner(User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        String role = user.getRole();
        if ((!UserRole.USER.equalsIgnoreCase(role)
                && !UserRole.ORGANIZER.equalsIgnoreCase(role)
                && !UserRole.ADMIN.equalsIgnoreCase(role))
                || user.getId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ticket access is not available for this account.");
        }
    }

    private ResponseStatusException notFoundTicket() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found.");
    }

}
