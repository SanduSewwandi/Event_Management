package com.evently.backend.admin;

import java.time.LocalDateTime;

public record PublicAnnouncementDto(Long id, String message, LocalDateTime createdAt) {
    static PublicAnnouncementDto fromEntity(PlatformAnnouncement entity) {
        return new PublicAnnouncementDto(entity.getId(), entity.getMessage(), entity.getCreatedAt());
    }
}
