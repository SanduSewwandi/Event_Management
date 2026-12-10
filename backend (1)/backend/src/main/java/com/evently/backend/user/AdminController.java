package com.evently.backend.user;

import com.evently.backend.admin.AdminAuditService;
import com.evently.backend.admin.AdminAnalyticsDto;
import com.evently.backend.admin.AdminAnalyticsService;
import com.evently.backend.admin.AnnouncementRequestDto;
import com.evently.backend.admin.AdminDashboardService;
import com.evently.backend.admin.AdminDashboardSummaryDto;
import com.evently.backend.admin.AdminEventService;
import com.evently.backend.admin.AdminPaymentDto;
import com.evently.backend.admin.AdminPaymentService;
import com.evently.backend.admin.AdminRegistrationService;
import com.evently.backend.admin.AdminUserService;
import com.evently.backend.admin.PlatformSettingsDto;
import com.evently.backend.admin.PlatformSettingsService;
import com.evently.backend.admin.UpdateCategorySettingDto;
import com.evently.backend.admin.UpdateTicketLimitDto;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.dto.EventResponse;
import com.evently.backend.payment.PaymentStatus;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.registration.dto.RegistrationResponse;
import com.evently.backend.report.ContentReportService;
import com.evently.backend.report.ReportStatus;
import com.evently.backend.report.dto.ContentReportResponseDto;
import com.evently.backend.report.dto.ReviewContentReportDto;
import com.evently.backend.user.dto.UpdateEventStatusDto;
import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import com.evently.backend.user.dto.ReviewOrganizerRequestDto;
import com.evently.backend.user.dto.UpdateUserRoleDto;
import com.evently.backend.user.dto.UpdateUserStatusDto;
import com.evently.backend.user.dto.UserSummaryDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "http://localhost:4200")
public class AdminController {

    private final OrganizerRequestService organizerRequestService;
    private final AuthHelper authHelper;
    private final AdminDashboardService dashboardService;
    private final AdminUserService adminUserService;
    private final AdminAuditService auditService;
    private final AdminEventService adminEventService;
    private final AdminPaymentService adminPaymentService;
    private final AdminRegistrationService adminRegistrationService;
    private final ContentReportService contentReportService;
    private final AdminAnalyticsService analyticsService;
    private final PlatformSettingsService platformSettingsService;

    public AdminController(OrganizerRequestService organizerRequestService,
                           AuthHelper authHelper,
                           AdminDashboardService dashboardService,
                           AdminUserService adminUserService,
                           AdminAuditService auditService,
                           AdminEventService adminEventService,
                           AdminPaymentService adminPaymentService,
                           AdminRegistrationService adminRegistrationService,
                           ContentReportService contentReportService,
                           AdminAnalyticsService analyticsService,
                           PlatformSettingsService platformSettingsService) {
        this.organizerRequestService = organizerRequestService;
        this.authHelper = authHelper;
        this.dashboardService = dashboardService;
        this.adminUserService = adminUserService;
        this.auditService = auditService;
        this.adminEventService = adminEventService;
        this.adminPaymentService = adminPaymentService;
        this.adminRegistrationService = adminRegistrationService;
        this.contentReportService = contentReportService;
        this.analyticsService = analyticsService;
        this.platformSettingsService = platformSettingsService;
    }

    @GetMapping("/dashboard")
    public AdminDashboardSummaryDto getDashboard(HttpServletRequest request) {
        authHelper.requireAdmin(request);
        return dashboardService.getSummary();
    }

    @GetMapping("/organizer-requests")
    public Page<OrganizerRequestResponseDto> getOrganizerRequests(
            HttpServletRequest request,
            @RequestParam(required = false) OrganizerRequestStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return organizerRequestService.getRequestsPage(status, pageable(page, size, "requestedAt"));
    }

    @PostMapping("/organizer-requests/{id}/approve")
    public OrganizerRequestResponseDto approveRequest(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReviewOrganizerRequestDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return organizerRequestService.approveRequest(id, dto, admin);
    }

    @PostMapping("/organizer-requests/{id}/reject")
    public OrganizerRequestResponseDto rejectRequest(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ReviewOrganizerRequestDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return organizerRequestService.rejectRequest(id, dto, admin);
    }

    @GetMapping("/users")
    public Page<UserSummaryDto> getAllUsers(
            HttpServletRequest request,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return adminUserService.searchUsers(
                search,
                role,
                active,
                pageable(page, size, "createdAt")
        );
    }

    @PatchMapping("/users/{id}/role")
    public UserSummaryDto updateUserRole(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRoleDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return adminUserService.updateRole(admin, id, dto);
    }

    @PatchMapping("/users/{id}/status")
    public UserSummaryDto updateUserStatus(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return adminUserService.updateStatus(admin, id, dto);
    }

    @GetMapping("/audit-logs")
    public Page<com.evently.backend.admin.AdminAuditLogDto> getAuditLogs(
            HttpServletRequest request,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return auditService.getPage(pageable(page, size, "occurredAt"));
    }

    @GetMapping("/events")
    public Page<EventResponse> getEvents(
            HttpServletRequest request,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) EventStatus status,
            @RequestParam(required = false) EventCategory category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return adminEventService.searchEvents(
                search, status, category, pageable(page, size, "createdAt")
        );
    }

    @PatchMapping("/events/{id}/status")
    public EventResponse updateEventStatus(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody UpdateEventStatusDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return adminEventService.updateEventStatus(admin, id, dto.status(), dto.reason());
    }

    @GetMapping("/registrations")
    public Page<RegistrationResponse> getRegistrations(
            HttpServletRequest request,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) RegistrationStatus status,
            @RequestParam(required = false) Long eventId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return adminRegistrationService.searchRegistrations(
                search, status, eventId, pageable(page, size, "registeredAt")
        );
    }

    @GetMapping("/payments")
    public Page<AdminPaymentDto> getPayments(
            HttpServletRequest request,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return adminPaymentService.searchPayments(
                search, status, from, to, pageable(page, size, "createdAt")
        );
    }

    @GetMapping("/reports")
    public Page<ContentReportResponseDto> getReports(
            HttpServletRequest request,
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        authHelper.requireAdmin(request);
        return contentReportService.search(
                status, search, pageable(page, size, "createdAt")
        );
    }

    @PostMapping("/reports/{id}/review")
    public ContentReportResponseDto reviewReport(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody ReviewContentReportDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return contentReportService.review(id, dto.status(), dto.notes(), admin);
    }

    @GetMapping("/analytics")
    public AdminAnalyticsDto getAnalytics(
            HttpServletRequest request,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to
    ) {
        authHelper.requireAdmin(request);
        return analyticsService.report(from, to);
    }

    @GetMapping(value = "/analytics/export", produces = "text/csv")
    public ResponseEntity<String> exportAnalytics(
            HttpServletRequest request,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to
    ) {
        authHelper.requireAdmin(request);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv"))
                .header("Content-Disposition", "attachment; filename=\"evently-admin-analytics.csv\"")
                .body(analyticsService.exportCsv(from, to));
    }

    @GetMapping("/settings")
    public PlatformSettingsDto getPlatformSettings(HttpServletRequest request) {
        authHelper.requireAdmin(request);
        return platformSettingsService.getSettings();
    }

    @PutMapping("/settings/rules")
    public PlatformSettingsDto updateTicketLimit(
            HttpServletRequest request,
            @Valid @RequestBody UpdateTicketLimitDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return platformSettingsService.updateTicketLimit(admin, dto.maxTicketsPerRegistration());
    }

    @PutMapping("/settings/categories/{category}")
    public PlatformSettingsDto updateCategory(
            HttpServletRequest request,
            @PathVariable String category,
            @RequestBody UpdateCategorySettingDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return platformSettingsService.updateCategory(admin, category, dto.enabled());
    }

    @PostMapping("/settings/announcements")
    public PlatformSettingsDto createAnnouncement(
            HttpServletRequest request,
            @Valid @RequestBody AnnouncementRequestDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return platformSettingsService.createAnnouncement(admin, dto.message(), dto.enabled());
    }

    @PutMapping("/settings/announcements/{id}")
    public PlatformSettingsDto updateAnnouncement(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody AnnouncementRequestDto dto
    ) {
        User admin = authHelper.requireAdmin(request);
        return platformSettingsService.updateAnnouncement(admin, id, dto.message(), dto.enabled());
    }

    private PageRequest pageable(int page, int size, String sortProperty) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Page must be non-negative and size must be between 1 and 100"
            );
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, sortProperty));
    }
}
