package com.evently.backend.user.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateUserStatusDto(
        @NotNull Boolean active,
        @Size(max = 500) String reason
) {}
