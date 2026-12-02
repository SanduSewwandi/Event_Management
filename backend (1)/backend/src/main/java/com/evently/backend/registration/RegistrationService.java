package com.evently.backend.registration;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@Service
public class RegistrationService {

    private final RegistrationRepository registrationRepository;
    private final EventRepository eventRepository;

    public RegistrationService(
            RegistrationRepository registrationRepository,
            EventRepository eventRepository) {
        this.registrationRepository = registrationRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional
    public RegistrationResponse register(
            Long eventId,
            RegistrationRequest request) {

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

        String email = request.attendeeEmail()
                .trim()
                .toLowerCase(Locale.ROOT);

        int requestedTickets = request.ticketCount() != null ? request.ticketCount() : 1;
        if (requestedTickets < 1 || requestedTickets > 5) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ticket count must be between 1 and 5"
            );
        }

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

            // Allow a cancelled registration to be reactivated if capacity allows
            checkAvailability(eventId, event.getCapacity(), requestedTickets);

            registration.setStatus(RegistrationStatus.CONFIRMED);
            registration.setAttendeeName(request.attendeeName().trim());
            registration.setAttendeeEmail(email);
            registration.setTicketCount(requestedTickets);

            return RegistrationResponse.fromEntity(
                    registrationRepository.save(registration)
            );
        }

        checkAvailability(eventId, event.getCapacity(), requestedTickets);

        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setAttendeeName(request.attendeeName().trim());
        registration.setAttendeeEmail(email);
        registration.setTicketCount(requestedTickets);
        registration.setStatus(RegistrationStatus.CONFIRMED);

        return RegistrationResponse.fromEntity(
                registrationRepository.save(registration)
        );
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getAll() {
        return registrationRepository
                .findAllByOrderByRegisteredAtDesc()
                .stream()
                .map(RegistrationResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getByAttendeeEmail(String email) {
        if (email == null || email.isBlank()) {
            return List.of();
        }
        return registrationRepository
                .findByAttendeeEmailIgnoreCaseOrderByRegisteredAtDesc(email.trim())
                .stream()
                .map(RegistrationResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public RegistrationResponse getById(Long id) {
        Registration registration = findRegistration(id);
        return RegistrationResponse.fromEntity(registration);
    }

    @Transactional
    public RegistrationResponse cancel(Long id, User currentUserIfPresent) {
        Registration registration = findRegistration(id);

        if (currentUserIfPresent != null) {
            boolean isOwnerAttendee = registration.getAttendeeEmail().equalsIgnoreCase(currentUserIfPresent.getEmail());
            boolean isAdmin = UserRole.ADMIN.equalsIgnoreCase(currentUserIfPresent.getRole());
            boolean isEventOrganizer = registration.getEvent() != null
                    && registration.getEvent().getOrganizer() != null
                    && registration.getEvent().getOrganizer().getId().equals(currentUserIfPresent.getId());

            if (!isOwnerAttendee && !isAdmin && !isEventOrganizer) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Access denied. You can only cancel your own registrations."
                );
            }
        }

        if (registration.getStatus() == RegistrationStatus.CANCELLED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Registration is already cancelled"
            );
        }

        registration.setStatus(RegistrationStatus.CANCELLED);

        return RegistrationResponse.fromEntity(
                registrationRepository.save(registration)
        );
    }

    private void checkAvailability(Long eventId, Integer capacity, int requestedTickets) {
        if (capacity == null || capacity <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This event is not accepting registrations"
            );
        }

        long currentlyBooked = registrationRepository.sumTicketsByEventIdAndStatus(
                eventId,
                RegistrationStatus.CONFIRMED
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
