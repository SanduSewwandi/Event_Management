package com.evently.backend.admin;

import java.time.LocalDateTime;
import java.util.List;

public record PlatformSettingsDto(
        int maxTicketsPerRegistration,
        List<CategorySetting> categories,
        List<Announcement> announcements
) {
    public record CategorySetting(String category, boolean enabled) {}
    public record Announcement(
            Long id,
            String message,
            boolean enabled,
            String createdBy,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        static Announcement fromEntity(PlatformAnnouncement entity) {
            return new Announcement(
                    entity.getId(),
                    entity.getMessage(),
                    entity.isEnabled(),
                    entity.getCreatedBy().getFullName(),
                    entity.getCreatedAt(),
                    entity.getUpdatedAt()
            );
        }
    }
}
