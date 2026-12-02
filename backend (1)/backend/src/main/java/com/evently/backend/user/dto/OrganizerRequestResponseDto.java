package com.evently.backend.user.dto;

import com.evently.backend.user.OrganizerRequest;
import com.evently.backend.user.OrganizerRequestStatus;

import java.time.LocalDateTime;

public record OrganizerRequestResponseDto(
        Long id,
        Long userId,
        String userName,
        String userEmail,
        String organizationName,
        String reason,
        OrganizerRequestStatus status,
        LocalDateTime requestedAt,
        LocalDateTime reviewedAt,
        String reviewNotes
) {
    public static OrganizerRequestResponseDto fromEntity(OrganizerRequest entity) {
        return new OrganizerRequestResponseDto(
                entity.getId(),
                entity.getUser().getId(),
                entity.getUser().getFullName(),
                entity.getUser().getEmail(),
                entity.getOrganizationName(),
                entity.getReason(),
                entity.getStatus(),
                entity.getRequestedAt(),
                entity.getReviewedAt(),
                entity.getReviewNotes()
        );
    }
}
