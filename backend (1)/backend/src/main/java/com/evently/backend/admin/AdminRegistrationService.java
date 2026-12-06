package com.evently.backend.admin;

import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.registration.dto.RegistrationResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AdminRegistrationService {
    private final RegistrationRepository registrationRepository;

    public AdminRegistrationService(RegistrationRepository registrationRepository) {
        this.registrationRepository = registrationRepository;
    }

    @Transactional(readOnly = true)
    public Page<RegistrationResponse> searchRegistrations(
            String search,
            RegistrationStatus status,
            Long eventId,
            Pageable pageable
    ) {
        Specification<Registration> specification = (root, query, criteria) -> {
            var predicates = criteria.conjunction();
            if (status != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("status"), status));
            }
            if (eventId != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("event").get("id"), eventId));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + escapeLike(search.trim().toLowerCase(Locale.ROOT)) + "%";
                var event = root.join("event");
                predicates = criteria.and(predicates, criteria.or(
                        criteria.like(criteria.lower(root.get("attendeeName")), pattern, '\\'),
                        criteria.like(criteria.lower(root.get("attendeeEmail")), pattern, '\\'),
                        criteria.like(criteria.lower(event.get("title")), pattern, '\\')
                ));
            }
            return predicates;
        };
        return registrationRepository.findAll(specification, pageable)
                .map(RegistrationResponse::fromEntity);
    }

    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
