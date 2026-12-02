package com.evently.backend.user;

import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import com.evently.backend.user.dto.ReviewOrganizerRequestDto;
import com.evently.backend.user.dto.UpdateUserRoleDto;
import com.evently.backend.user.dto.UserSummaryDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "http://localhost:4200")
public class AdminController {

    private final OrganizerRequestService organizerRequestService;
    private final UserRepository userRepository;
    private final AuthHelper authHelper;

    public AdminController(OrganizerRequestService organizerRequestService,
                           UserRepository userRepository,
                           AuthHelper authHelper) {
        this.organizerRequestService = organizerRequestService;
        this.userRepository = userRepository;
        this.authHelper = authHelper;
    }

    @GetMapping("/organizer-requests")
    public List<OrganizerRequestResponseDto> getOrganizerRequests(
            HttpServletRequest request,
            @RequestParam(required = false) OrganizerRequestStatus status
    ) {
        authHelper.requireAdmin(request);
        return organizerRequestService.getAllRequests(status);
    }

    @PostMapping("/organizer-requests/{id}/approve")
    public OrganizerRequestResponseDto approveRequest(
            HttpServletRequest request,
            @PathVariable Long id,
            @RequestBody(required = false) ReviewOrganizerRequestDto dto
    ) {
        authHelper.requireAdmin(request);
        return organizerRequestService.approveRequest(id, dto);
    }

    @PostMapping("/organizer-requests/{id}/reject")
    public OrganizerRequestResponseDto rejectRequest(
            HttpServletRequest request,
            @PathVariable Long id,
            @RequestBody(required = false) ReviewOrganizerRequestDto dto
    ) {
        authHelper.requireAdmin(request);
        return organizerRequestService.rejectRequest(id, dto);
    }

    @GetMapping("/users")
    public List<UserSummaryDto> getAllUsers(HttpServletRequest request) {
        authHelper.requireAdmin(request);
        return userRepository.findAll().stream()
                .map(UserSummaryDto::fromEntity)
                .toList();
    }

    @PatchMapping("/users/{id}/role")
    public UserSummaryDto updateUserRole(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRoleDto dto
    ) {
        authHelper.requireAdmin(request);
        User targetUser = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        targetUser.setRole(dto.role().toUpperCase());
        User updated = userRepository.save(targetUser);
        return UserSummaryDto.fromEntity(updated);
    }
}
