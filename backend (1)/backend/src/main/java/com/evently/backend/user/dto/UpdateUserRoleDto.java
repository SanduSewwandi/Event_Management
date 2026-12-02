package com.evently.backend.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserRoleDto(
        @NotBlank
        @Pattern(regexp = "^(USER|ORGANIZER|ADMIN)$", message = "Role must be USER, ORGANIZER, or ADMIN")
        String role
) {}
