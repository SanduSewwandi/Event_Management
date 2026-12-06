package com.evently.backend.report;

import com.evently.backend.admin.AdminAuditService;
import com.evently.backend.admin.AdminEventService;
import com.evently.backend.admin.AdminUserService;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.Event;
import com.evently.backend.event.EventRepository;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import com.evently.backend.user.dto.UpdateUserStatusDto;
import com.evently.backend.report.dto.ContentReportResponseDto;
import com.evently.backend.report.dto.CreateContentReportDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ContentReportService {
    private final ContentReportRepository reportRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final AdminAuditService auditService;
    private final AdminEventService adminEventService;
    private final AdminUserService adminUserService;

    public ContentReportService(
            ContentReportRepository reportRepository,
            EventRepository eventRepository,
            UserRepository userRepository,
            AdminAuditService auditService,
            AdminEventService adminEventService,
            AdminUserService adminUserService
    ) {
        this.reportRepository = reportRepository;
        this.eventRepository = eventRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.adminEventService = adminEventService;
        this.adminUserService = adminUserService;
    }

    @Transactional
    public ContentReportResponseDto create(User reporter, CreateContentReportDto request) {
        String targetName;
        if (request.targetType() == ReportTargetType.EVENT) {
            targetName = eventRepository.findById(request.targetId())
                    .map(Event::getTitle)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));
        } else {
            User target = userRepository.findById(request.targetId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Organizer not found."));
            if (!UserRole.ORGANIZER.equalsIgnoreCase(target.getRole())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reports of this type must target an organizer.");
            }
            targetName = target.getFullName();
        }
        ContentReport report = reportRepository.save(new ContentReport(
                request.targetType(),
                request.targetId(),
                reporter,
                request.reason().trim(),
                request.details() == null ? null : request.details().trim()
        ));
        return ContentReportResponseDto.fromEntity(report, targetName);
    }

    @Transactional(readOnly = true)
    public Page<ContentReportResponseDto> search(
            ReportStatus status,
            String search,
            Pageable pageable
    ) {
        var specification = (org.springframework.data.jpa.domain.Specification<ContentReport>) (root, query, criteria) -> {
            var predicates = criteria.conjunction();
            if (status != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("status"), status));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + escapeLike(search.trim().toLowerCase(java.util.Locale.ROOT)) + "%";
                predicates = criteria.and(predicates, criteria.or(
                        criteria.like(criteria.lower(root.get("reason")), pattern, '\\'),
                        criteria.like(criteria.lower(root.get("details")), pattern, '\\'),
                        criteria.like(criteria.lower(root.join("reporter").get("fullName")), pattern, '\\'),
                        criteria.like(criteria.lower(root.join("reporter").get("email")), pattern, '\\')
                ));
            }
            return predicates;
        };
        Page<ContentReport> reports = reportRepository.findAll(specification, pageable);
        Map<Long, String> eventNames = eventRepository.findAllById(reports.getContent().stream()
                .filter(report -> report.getTargetType() == ReportTargetType.EVENT)
                .map(ContentReport::getTargetId)
                .distinct()
                .toList()).stream().collect(Collectors.toMap(Event::getId, Event::getTitle));
        Map<Long, String> organizerNames = userRepository.findAllById(reports.getContent().stream()
                .filter(report -> report.getTargetType() == ReportTargetType.ORGANIZER)
                .map(ContentReport::getTargetId)
                .distinct()
                .toList()).stream().collect(Collectors.toMap(User::getId, User::getFullName));
        return reports.map(report -> ContentReportResponseDto.fromEntity(
                report,
                (report.getTargetType() == ReportTargetType.EVENT ? eventNames : organizerNames)
                        .getOrDefault(
                                report.getTargetId(),
                                "Deleted " + report.getTargetType().name().toLowerCase(java.util.Locale.ROOT)
                        )
        ));
    }

    @Transactional
    public ContentReportResponseDto review(
            Long id,
            ReportStatus status,
            String notes,
            User admin
    ) {
        if (status == ReportStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A reviewed report cannot return to pending.");
        }
        ContentReport report = reportRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found."));
        if (report.getStatus() != ReportStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This report has already been reviewed.");
        }
        if (status == ReportStatus.ACTION_TAKEN) {
            if (report.getTargetType() == ReportTargetType.EVENT) {
                adminEventService.updateEventStatus(
                        admin, report.getTargetId(), EventStatus.UNPUBLISHED, notes
                );
            } else {
                adminUserService.updateStatus(
                        admin, report.getTargetId(), new UpdateUserStatusDto(false, notes)
                );
            }
        }
        report.review(status, notes.trim(), admin);
        auditService.record(
                admin,
                "REPORT_REVIEWED",
                "REPORT",
                id,
                "Report decision recorded as " + status,
                notes.trim()
        );
        String targetName = report.getTargetType() == ReportTargetType.EVENT
                ? eventRepository.findById(report.getTargetId()).map(Event::getTitle).orElse("Deleted event")
                : userRepository.findById(report.getTargetId()).map(User::getFullName).orElse("Deleted organizer");
        return ContentReportResponseDto.fromEntity(report, targetName);
    }

    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
