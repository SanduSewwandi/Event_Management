package com.evently.backend.payment.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PaymentInitiationRequest(
        @NotBlank @Size(max = 100) String attendeeName,
        @NotBlank @Email @Size(max = 150) String attendeeEmail,
        @NotBlank @Size(max = 20) String phone,
        @NotBlank @Size(max = 100) String address,
        @NotBlank @Size(max = 50) String city,
        @NotBlank @Size(max = 50) String country,
        @Min(1) Integer ticketCount
) {}
