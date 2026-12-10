package com.evently.backend.payment;

import com.evently.backend.registration.Registration;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "payment_attempts",
        indexes = {
                @Index(name = "idx_payment_attempts_registration", columnList = "registration_id"),
                @Index(name = "idx_payment_attempts_status", columnList = "payment_status")
        },
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_payment_attempt_order_id", columnNames = "merchant_order_id"),
                @UniqueConstraint(name = "uk_payment_attempt_public_id", columnNames = "public_id"),
                @UniqueConstraint(name = "uk_payment_attempt_payhere_id", columnNames = "payhere_payment_id")
        }
)
public class PaymentAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "public_id", nullable = false, updatable = false, length = 36)
    private String publicId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "registration_id", nullable = false)
    private Registration registration;

    @Column(name = "merchant_order_id", nullable = false, updatable = false, length = 64)
    private String merchantOrderId;

    @Column(name = "payhere_payment_id", length = 100)
    private String payherePaymentId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 24)
    private PaymentStatus status = PaymentStatus.PENDING;

    @Column(name = "gateway_status_code", length = 8)
    private String gatewayStatusCode;

    @Column(name = "payment_method", length = 50)
    private String paymentMethod;

    @Column(name = "status_message", length = 255)
    private String statusMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    protected PaymentAttempt() {
    }

    public PaymentAttempt(
            String publicId,
            Registration registration,
            String merchantOrderId,
            BigDecimal amount,
            String currency
    ) {
        this.publicId = publicId;
        this.registration = registration;
        this.merchantOrderId = merchantOrderId;
        this.amount = amount;
        this.currency = currency;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getPublicId() { return publicId; }
    public Registration getRegistration() { return registration; }
    public String getMerchantOrderId() { return merchantOrderId; }
    public String getPayherePaymentId() { return payherePaymentId; }
    public BigDecimal getAmount() { return amount; }
    public String getCurrency() { return currency; }
    public PaymentStatus getStatus() { return status; }
    public String getGatewayStatusCode() { return gatewayStatusCode; }
    public String getPaymentMethod() { return paymentMethod; }
    public String getStatusMessage() { return statusMessage; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public LocalDateTime getVerifiedAt() { return verifiedAt; }

    public void setPayherePaymentId(String payherePaymentId) { this.payherePaymentId = payherePaymentId; }
    public void setStatus(PaymentStatus status) { this.status = status; }
    public void setGatewayStatusCode(String gatewayStatusCode) { this.gatewayStatusCode = gatewayStatusCode; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    public void setStatusMessage(String statusMessage) { this.statusMessage = statusMessage; }
    public void setVerifiedAt(LocalDateTime verifiedAt) { this.verifiedAt = verifiedAt; }
}
