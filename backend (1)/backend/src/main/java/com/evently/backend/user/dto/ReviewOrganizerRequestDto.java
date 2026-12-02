package com.evently.backend.user.dto;

import jakarta.validation.constraints.Size;

public record ReviewOrganizerRequestDto(
        @Size(max = 500)
        String reviewNotes
) {}
