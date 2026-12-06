package com.evently.backend.admin;

import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.user.OrganizerRequestRepository;
import com.evently.backend.user.OrganizerRequestStatus;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminDashboardService {

    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final OrganizerRequestRepository organizerRequestRepository;
    private final AdminAuditLogRepository auditLogRepository;

    public AdminDashboardService(
            UserRepository userRepository,
            EventRepository eventRepository,
            RegistrationRepository registrationRepository,
            OrganizerRequestRepository organizerRequestRepository,
            AdminAuditLogRepository auditLogRepository
    ) {
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.organizerRequestRepository = organizerRequestRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(readOnly = true)
    public AdminDashboardSummaryDto getSummary() {
        return new AdminDashboardSummaryDto(
                userRepository.count(),
                userRepository.countByActiveTrue(),
                userRepository.countByActiveFalse(),
                userRepository.countByRoleIgnoreCase(UserRole.ORGANIZER),
                eventRepository.count(),
                eventRepository.countByStatus(EventStatus.PUBLISHED),
                eventRepository.countByStatus(EventStatus.UNPUBLISHED),
                registrationRepository.count(),
                organizerRequestRepository.countByStatus(OrganizerRequestStatus.PENDING),
                auditLogRepository.findAllByOrderByOccurredAtDesc(PageRequest.of(0, 8))
                        .map(AdminAuditLogDto::fromEntity)
                        .getContent()
        );
    }
}
