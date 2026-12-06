package com.evently.backend.admin;

import java.util.List;

public record AdminDashboardSummaryDto(
        long totalUsers,
        long activeUsers,
        long suspendedUsers,
        long totalOrganizers,
        long totalEvents,
        long publishedEvents,
        long unpublishedEvents,
        long totalRegistrations,
        long pendingOrganizerRequests,
        List<AdminAuditLogDto> recentActivity
) {}
