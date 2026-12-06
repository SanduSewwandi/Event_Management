package com.evently.backend.user;

import com.evently.backend.user.dto.CreateOrganizerRequestDto;
import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import com.evently.backend.user.dto.ReviewOrganizerRequestDto;
import com.evently.backend.admin.AdminAuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class OrganizerRequestService {

    private final OrganizerRequestRepository organizerRequestRepository;
    private final UserRepository userRepository;
    private final AdminAuditService adminAuditService;

    public OrganizerRequestService(OrganizerRequestRepository organizerRequestRepository,
                                   UserRepository userRepository,
                                   AdminAuditService adminAuditService) {
        this.organizerRequestRepository = organizerRequestRepository;
        this.userRepository = userRepository;
        this.adminAuditService = adminAuditService;
    }

    @Transactional
    public OrganizerRequestResponseDto submitRequest(User user, CreateOrganizerRequestDto dto) {
        if (UserRole.ORGANIZER.equalsIgnoreCase(user.getRole()) || UserRole.ADMIN.equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You already have organizer or administrator privileges"
            );
        }

        if (organizerRequestRepository.existsByUserIdAndStatus(user.getId(), OrganizerRequestStatus.PENDING)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You already have a pending organizer access request awaiting review"
            );
        }

        OrganizerRequest request = new OrganizerRequest(
                user,
                dto.organizationName() != null ? dto.organizationName().trim() : null,
                dto.reason().trim()
        );

        OrganizerRequest saved = organizerRequestRepository.save(request);
        return OrganizerRequestResponseDto.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public OrganizerRequestResponseDto getMyLatestStatus(User user) {
        return organizerRequestRepository.findFirstByUserIdOrderByRequestedAtDesc(user.getId())
                .map(OrganizerRequestResponseDto::fromEntity)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<OrganizerRequestResponseDto> getAllRequests(OrganizerRequestStatus status) {
        List<OrganizerRequest> list = status != null
                ? organizerRequestRepository.findByStatusOrderByRequestedAtDesc(status)
                : organizerRequestRepository.findAllByOrderByRequestedAtDesc();

        return list.stream()
                .map(OrganizerRequestResponseDto::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<OrganizerRequestResponseDto> getRequestsPage(
            OrganizerRequestStatus status,
            Pageable pageable
    ) {
        Page<OrganizerRequest> page = status != null
                ? organizerRequestRepository.findByStatusOrderByRequestedAtDesc(status, pageable)
                : organizerRequestRepository.findAllByOrderByRequestedAtDesc(pageable);
        return page.map(OrganizerRequestResponseDto::fromEntity);
    }

    @Transactional
    public OrganizerRequestResponseDto approveRequest(Long requestId, ReviewOrganizerRequestDto dto) {
        return approveRequest(requestId, dto, null);
    }

    @Transactional
    public OrganizerRequestResponseDto approveRequest(
            Long requestId,
            ReviewOrganizerRequestDto dto,
            User admin
    ) {
        OrganizerRequest request = organizerRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Organizer request not found"
                ));
        requirePending(request);

        request.setStatus(OrganizerRequestStatus.APPROVED);
        request.setReviewedAt(LocalDateTime.now());
        if (dto != null && dto.reviewNotes() != null) {
            request.setReviewNotes(dto.reviewNotes().trim());
        }

        User user = request.getUser();
        user.setRole(UserRole.ORGANIZER);
        userRepository.save(user);

        OrganizerRequest saved = organizerRequestRepository.save(request);
        if (admin != null) {
            adminAuditService.record(
                    admin, "ORGANIZER_REQUEST_APPROVED", "ORGANIZER_REQUEST",
                    requestId, "Organizer request approved", null
            );
        }
        return OrganizerRequestResponseDto.fromEntity(saved);
    }

    @Transactional
    public OrganizerRequestResponseDto rejectRequest(Long requestId, ReviewOrganizerRequestDto dto) {
        return rejectRequest(requestId, dto, null);
    }

    @Transactional
    public OrganizerRequestResponseDto rejectRequest(
            Long requestId,
            ReviewOrganizerRequestDto dto,
            User admin
    ) {
        OrganizerRequest request = organizerRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Organizer request not found"
                ));
        requirePending(request);
        String rejectionReason = dto != null && dto.reviewNotes() != null
                ? dto.reviewNotes().trim()
                : "";
        if (rejectionReason.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A rejection reason is required"
            );
        }

        request.setStatus(OrganizerRequestStatus.REJECTED);
        request.setReviewedAt(LocalDateTime.now());
        request.setReviewNotes(rejectionReason);

        OrganizerRequest saved = organizerRequestRepository.save(request);
        if (admin != null) {
            adminAuditService.record(
                    admin, "ORGANIZER_REQUEST_REJECTED", "ORGANIZER_REQUEST",
                    requestId, "Organizer request rejected", rejectionReason
            );
        }
        return OrganizerRequestResponseDto.fromEntity(saved);
    }

    private void requirePending(OrganizerRequest request) {
        if (request.getStatus() != OrganizerRequestStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only pending organizer requests can be reviewed"
            );
        }
    }
}
