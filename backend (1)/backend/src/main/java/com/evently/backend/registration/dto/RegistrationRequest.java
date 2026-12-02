
package com.evently.backend.registration.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegistrationRequest(

        @NotBlank(message = "Attendee name is required")
        @Size(max = 100, message = "Name cannot exceed 100 characters")
        String attendeeName,

        @NotBlank(message = "Email is required")
        @Email(message = "Please provide a valid email address")
        @Size(max = 150, message = "Email cannot exceed 150 characters")
        String attendeeEmail,

        @Min(value = 1, message = "Ticket count must be between 1 and 5")
        @Max(value = 5, message = "Ticket count must be between 1 and 5")
        Integer ticketCount

) {
    public RegistrationRequest(String attendeeName, String attendeeEmail) {
        this(attendeeName, attendeeEmail, 1);
    }
}

