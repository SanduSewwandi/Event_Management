package com.evently.backend.admin;

import com.evently.backend.payment.PaymentAttempt;
import com.evently.backend.payment.PaymentStatus;
import com.evently.backend.registration.RegistrationStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminPaymentDto(
        Long id,
        String paymentId,
        String merchantOrderId,
        String payherePaymentId,
        Long registrationId,
        RegistrationStatus registrationStatus,
        Long eventId,
        String eventTitle,
        String attendeeName,
        String attendeeEmail,
        BigDecimal amount,
        String currency,
        PaymentStatus status,
        String paymentMethod,
        String statusMessage,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime verifiedAt
) {
    public static AdminPaymentDto fromEntity(PaymentAttempt attempt) {
        var registration = attempt.getRegistration();
        var event = registration.getEvent();
        return new AdminPaymentDto(
                attempt.getId(),
                attempt.getPublicId(),
                attempt.getMerchantOrderId(),
                attempt.getPayherePaymentId(),
                registration.getId(),
                registration.getStatus(),
                event.getId(),
                event.getTitle(),
                registration.getAttendeeName(),
                registration.getAttendeeEmail(),
                attempt.getAmount(),
                attempt.getCurrency(),
                attempt.getStatus(),
                attempt.getPaymentMethod(),
                attempt.getStatusMessage(),
                attempt.getCreatedAt(),
                attempt.getUpdatedAt(),
                attempt.getVerifiedAt()
        );
    }
}
