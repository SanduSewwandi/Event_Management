package com.evently.backend.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateOrganizerRequestDto(
        @Size(max = 150)
        String organizationName,

        @NotBlank(message = "Please provide reasons or details for requesting organizer access")
        @Size(max = 1000)
        String reason
) {}
