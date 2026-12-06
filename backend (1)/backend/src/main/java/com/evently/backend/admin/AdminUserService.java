package com.evently.backend.admin;

import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import com.evently.backend.user.dto.UpdateUserRoleDto;
import com.evently.backend.user.dto.UpdateUserStatusDto;
import com.evently.backend.user.dto.UserSummaryDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class AdminUserService {

    private final UserRepository userRepository;
    private final AdminAuditService auditService;

    public AdminUserService(UserRepository userRepository, AdminAuditService auditService) {
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Page<UserSummaryDto> searchUsers(
            String search,
            String role,
            Boolean active,
            Pageable pageable
    ) {
        String normalizedSearch = search == null || search.isBlank() ? null : search.trim();
        String normalizedRole = role == null || role.isBlank() ? null : role.trim();
        return userRepository.findAll((root, query, criteriaBuilder) -> {
            List<Predicate> filters = new ArrayList<>();
            if (normalizedSearch != null) {
                String escapedSearch = normalizedSearch
                        .replace("\\", "\\\\")
                        .replace("%", "\\%")
                        .replace("_", "\\_")
                        .toLowerCase(Locale.ROOT);
                String pattern = "%" + escapedSearch + "%";
                filters.add(criteriaBuilder.or(
                        criteriaBuilder.like(
                                criteriaBuilder.lower(root.<String>get("fullName")),
                                pattern,
                                '\\'
                        ),
                        criteriaBuilder.like(
                                criteriaBuilder.lower(root.<String>get("email")),
                                pattern,
                                '\\'
                        )
                ));
            }
            if (normalizedRole != null) {
                filters.add(criteriaBuilder.equal(
                        criteriaBuilder.upper(root.<String>get("role")),
                        normalizedRole.toUpperCase(Locale.ROOT)
                ));
            }
            if (active != null) {
                filters.add(criteriaBuilder.equal(root.<Boolean>get("active"), active));
            }
            return criteriaBuilder.and(filters.toArray(Predicate[]::new));
        }, pageable)
                .map(UserSummaryDto::fromEntity);
    }

    @Transactional
    public UserSummaryDto updateRole(User admin, Long userId, UpdateUserRoleDto dto) {
        User target = findUser(userId);
        String previousRole = target.getRole();
        String newRole = dto.role();

        if (previousRole.equalsIgnoreCase(newRole)) {
            return UserSummaryDto.fromEntity(target);
        }
        if (target.getId().equals(admin.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You cannot change your own role"
            );
        }
        if (target.isActive()
                && UserRole.ADMIN.equalsIgnoreCase(previousRole)
                && !UserRole.ADMIN.equalsIgnoreCase(newRole)
                && userRepository.countByRoleIgnoreCaseAndActiveTrue(UserRole.ADMIN) <= 1) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The last active administrator cannot be demoted"
            );
        }

        target.setRole(newRole);
        User updated = userRepository.save(target);
        auditService.record(
                admin,
                "USER_ROLE_CHANGED",
                "USER",
                userId,
                "User role changed from " + previousRole + " to " + newRole,
                null
        );
        return UserSummaryDto.fromEntity(updated);
    }

    @Transactional
    public UserSummaryDto updateStatus(User admin, Long userId, UpdateUserStatusDto dto) {
        User target = findUser(userId);
        boolean active = dto.active();
        if (target.isActive() == active) {
            return UserSummaryDto.fromEntity(target);
        }
        if (!active && target.getId().equals(admin.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You cannot suspend your own account"
            );
        }
        if (!active
                && UserRole.ADMIN.equalsIgnoreCase(target.getRole())
                && userRepository.countByRoleIgnoreCaseAndActiveTrue(UserRole.ADMIN) <= 1) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The last active administrator cannot be suspended"
            );
        }

        String reason = dto.reason() == null ? null : dto.reason().trim();
        if (!active && (reason == null || reason.isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A reason is required when suspending an account"
            );
        }

        target.setActive(active);
        User updated = userRepository.save(target);
        auditService.record(
                admin,
                active ? "USER_REACTIVATED" : "USER_SUSPENDED",
                "USER",
                userId,
                active ? "User account reactivated" : "User account suspended",
                reason
        );
        return UserSummaryDto.fromEntity(updated);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }
}
