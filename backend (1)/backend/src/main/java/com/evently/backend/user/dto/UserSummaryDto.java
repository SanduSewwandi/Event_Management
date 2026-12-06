package com.evently.backend.user.dto;

import com.evently.backend.user.User;
import java.time.LocalDateTime;

public record UserSummaryDto(
        Long id,
        String fullName,
        String email,
        String role,
        boolean active,
        LocalDateTime createdAt
) {
    public static UserSummaryDto fromEntity(User user) {
        return new UserSummaryDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.isActive(),
                user.getCreatedAt()
        );
    }
}
