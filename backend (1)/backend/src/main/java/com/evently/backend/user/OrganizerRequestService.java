package com.evently.backend.user;

import com.evently.backend.user.dto.CreateOrganizerRequestDto;
import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import com.evently.backend.user.dto.ReviewOrganizerRequestDto;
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

    public OrganizerRequestService(OrganizerRequestRepository organizerRequestRepository,
                                   UserRepository userRepository) {
        this.organizerRequestRepository = organizerRequestRepository;
        this.userRepository = userRepository;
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

    @Transactional
    public OrganizerRequestResponseDto approveRequest(Long requestId, ReviewOrganizerRequestDto dto) {
        OrganizerRequest request = organizerRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Organizer request not found"
                ));

        request.setStatus(OrganizerRequestStatus.APPROVED);
        request.setReviewedAt(LocalDateTime.now());
        if (dto != null && dto.reviewNotes() != null) {
            request.setReviewNotes(dto.reviewNotes().trim());
        }

        User user = request.getUser();
        user.setRole(UserRole.ORGANIZER);
        userRepository.save(user);

        OrganizerRequest saved = organizerRequestRepository.save(request);
        return OrganizerRequestResponseDto.fromEntity(saved);
    }

    @Transactional
    public OrganizerRequestResponseDto rejectRequest(Long requestId, ReviewOrganizerRequestDto dto) {
        OrganizerRequest request = organizerRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Organizer request not found"
                ));

        request.setStatus(OrganizerRequestStatus.REJECTED);
        request.setReviewedAt(LocalDateTime.now());
        if (dto != null && dto.reviewNotes() != null) {
            request.setReviewNotes(dto.reviewNotes().trim());
        }

        OrganizerRequest saved = organizerRequestRepository.save(request);
        return OrganizerRequestResponseDto.fromEntity(saved);
    }
}
