package com.evently.backend.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnnouncementRequestDto(
        @NotBlank @Size(max = 500) String message,
        boolean enabled
) {}
