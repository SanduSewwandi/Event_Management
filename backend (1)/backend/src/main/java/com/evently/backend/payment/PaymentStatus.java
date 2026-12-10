package com.evently.backend.payment;

public enum PaymentStatus {
    PENDING,
    SUCCESS,
    FAILED,
    CANCELLED,
    CHARGEDBACK,
    EXPIRED,
    REVIEW_REQUIRED
}
