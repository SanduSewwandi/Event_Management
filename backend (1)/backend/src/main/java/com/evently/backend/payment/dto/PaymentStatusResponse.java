package com.evently.backend.payment.dto;

import com.evently.backend.payment.PaymentAttempt;
import com.evently.backend.payment.PaymentStatus;
import com.evently.backend.registration.RegistrationStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentStatusResponse(
        String paymentId,
        Long registrationId,
        Long eventId,
        String eventTitle,
        BigDecimal amount,
        String currency,
        PaymentStatus status,
        RegistrationStatus registrationStatus,
        String statusMessage,
        LocalDateTime createdAt,
        LocalDateTime verifiedAt,
        boolean retryAllowed
) {
    public static PaymentStatusResponse fromEntity(PaymentAttempt attempt, boolean retryAllowed) {
        return new PaymentStatusResponse(
                attempt.getPublicId(),
                attempt.getRegistration().getId(),
                attempt.getRegistration().getEvent().getId(),
                attempt.getRegistration().getEvent().getTitle(),
                attempt.getAmount(),
                attempt.getCurrency(),
                attempt.getStatus(),
                attempt.getRegistration().getStatus(),
                attempt.getStatusMessage(),
                attempt.getCreatedAt(),
                attempt.getVerifiedAt(),
                retryAllowed
        );
    }
}
