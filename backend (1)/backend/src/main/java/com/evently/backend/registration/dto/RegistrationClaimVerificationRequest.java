package com.evently.backend.registration.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegistrationClaimVerificationRequest(
        @NotBlank(message = "Verification token is required")
        @Size(max = 128, message = "Verification token is invalid")
        String token
) {
}
