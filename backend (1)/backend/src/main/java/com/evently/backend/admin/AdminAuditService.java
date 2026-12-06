package com.evently.backend.admin;

import com.evently.backend.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAuditService {

    private final AdminAuditLogRepository repository;

    public AdminAuditService(AdminAuditLogRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void record(
            User admin,
            String actionType,
            String targetType,
            Long targetId,
            String description,
            String reason
    ) {
        repository.save(new AdminAuditLog(
                admin,
                actionType,
                targetType,
                targetId,
                description,
                reason
        ));
    }

    @Transactional(readOnly = true)
    public Page<AdminAuditLogDto> getPage(Pageable pageable) {
        return repository.findAllByOrderByOccurredAtDesc(pageable)
                .map(AdminAuditLogDto::fromEntity);
    }
}
