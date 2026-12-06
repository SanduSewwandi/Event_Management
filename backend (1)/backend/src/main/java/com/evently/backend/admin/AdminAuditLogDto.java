package com.evently.backend.admin;

import java.time.LocalDateTime;

public record AdminAuditLogDto(
        Long id,
        Long adminId,
        String adminName,
        String actionType,
        String targetType,
        Long targetId,
        String description,
        String reason,
        LocalDateTime occurredAt
) {
    public static AdminAuditLogDto fromEntity(AdminAuditLog entry) {
        return new AdminAuditLogDto(
                entry.getId(),
                entry.getAdmin().getId(),
                entry.getAdmin().getFullName(),
                entry.getActionType(),
                entry.getTargetType(),
                entry.getTargetId(),
                entry.getDescription(),
                entry.getReason(),
                entry.getOccurredAt()
        );
    }
}
