package com.evently.backend.user.dto;

import com.evently.backend.event.EventStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateEventStatusDto(
        @NotNull EventStatus status,
        @NotBlank @Size(max = 500) String reason
) {}
