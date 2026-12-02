
package com.evently.backend.registration.dto;

import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationStatus;
import java.time.LocalDateTime;

public record RegistrationResponse(
        Long id,
        Long eventId,
        String eventTitle,
        String attendeeName,
        String attendeeEmail,
        Integer ticketCount,
        RegistrationStatus status,
        LocalDateTime registeredAt
) {

    public static RegistrationResponse fromEntity(
            Registration registration) {

        return new RegistrationResponse(
                registration.getId(),
                registration.getEvent().getId(),
                registration.getEvent().getTitle(),
                registration.getAttendeeName(),
                registration.getAttendeeEmail(),
                registration.getTicketCount() != null ? registration.getTicketCount() : 1,
                registration.getStatus(),
                registration.getRegisteredAt()
        );
    }
}
