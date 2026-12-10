package com.evently.backend.admin;

import com.evently.backend.payment.PaymentAttempt;
import com.evently.backend.payment.PaymentAttemptRepository;
import com.evently.backend.payment.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Locale;

@Service
public class AdminPaymentService {
    private final PaymentAttemptRepository paymentRepository;

    public AdminPaymentService(PaymentAttemptRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    @Transactional(readOnly = true)
    public Page<AdminPaymentDto> searchPayments(
            String search,
            PaymentStatus status,
            LocalDate from,
            LocalDate to,
            Pageable pageable
    ) {
        Specification<PaymentAttempt> specification = (root, query, criteria) -> {
            var predicates = criteria.conjunction();
            if (status != null) {
                predicates = criteria.and(predicates, criteria.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates = criteria.and(
                        predicates,
                        criteria.greaterThanOrEqualTo(root.get("createdAt"), from.atStartOfDay())
                );
            }
            if (to != null) {
                predicates = criteria.and(
                        predicates,
                        criteria.lessThan(root.get("createdAt"), to.plusDays(1).atStartOfDay())
                );
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + escapeLike(search.trim().toLowerCase(Locale.ROOT)) + "%";
                var registration = root.join("registration");
                var event = registration.join("event");
                predicates = criteria.and(predicates, criteria.or(
                        criteria.like(criteria.lower(root.get("merchantOrderId")), pattern, '\\'),
                        criteria.like(criteria.lower(root.get("publicId")), pattern, '\\'),
                        criteria.like(criteria.lower(event.get("title")), pattern, '\\')
                ));
            }
            return predicates;
        };
        return paymentRepository.findAll(specification, pageable)
                .map(AdminPaymentDto::fromEntity);
    }

    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
