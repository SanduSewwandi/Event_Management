package com.evently.backend.report.dto;

import com.evently.backend.report.ContentReport;
import com.evently.backend.report.ReportStatus;
import com.evently.backend.report.ReportTargetType;

import java.time.LocalDateTime;

public record ContentReportResponseDto(
        Long id,
        ReportTargetType targetType,
        Long targetId,
        String targetName,
        Long reporterId,
        String reporterName,
        String reporterEmail,
        String reason,
        String details,
        ReportStatus status,
        String reviewNotes,
        String reviewerName,
        LocalDateTime createdAt,
        LocalDateTime reviewedAt
) {
    public static ContentReportResponseDto fromEntity(ContentReport report, String targetName) {
        return new ContentReportResponseDto(
                report.getId(),
                report.getTargetType(),
                report.getTargetId(),
                targetName,
                report.getReporter().getId(),
                report.getReporter().getFullName(),
                report.getReporter().getEmail(),
                report.getReason(),
                report.getDetails(),
                report.getStatus(),
                report.getReviewNotes(),
                report.getReviewedBy() == null ? null : report.getReviewedBy().getFullName(),
                report.getCreatedAt(),
                report.getReviewedAt()
        );
    }
}
