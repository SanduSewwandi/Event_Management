
package com.evently.backend.registration;

import com.evently.backend.event.Event;
import com.evently.backend.user.User;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "registrations",
        indexes = {
                @Index(name = "idx_registrations_attendee_user_id", columnList = "attendee_user_id")
        },
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_registration_event_email",
                        columnNames = {"event_id", "attendee_email"}
                )
        }
)
public class Registration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attendee_user_id")
    private User attendeeUser;

    @Column(name = "attendee_name", nullable = false, length = 100)
    private String attendeeName;

    @Column(name = "attendee_email", nullable = false, length = 150)
    private String attendeeEmail;

    @Column(name = "ticket_count", nullable = false, columnDefinition = "integer default 1")
    private Integer ticketCount = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RegistrationStatus status = RegistrationStatus.CONFIRMED;

    @Column(nullable = false, updatable = false)
    private LocalDateTime registeredAt;

    @Column(name = "reservation_expires_at")
    private LocalDateTime reservationExpiresAt;

    @Column(name = "confirmed_payment_order_id", length = 64)
    private String confirmedPaymentOrderId;

    public Registration() {
    }

    @PrePersist
    protected void onCreate() {
        if (registeredAt == null) {
            registeredAt = LocalDateTime.now();
        }
        if (ticketCount == null || ticketCount <= 0) {
            ticketCount = 1;
        }
    }

    public Long getId() {
        return id;
    }

    public Event getEvent() {
        return event;
    }

    public void setEvent(Event event) {
        this.event = event;
    }

    public User getAttendeeUser() {
        return attendeeUser;
    }

    public void setAttendeeUser(User attendeeUser) {
        this.attendeeUser = attendeeUser;
    }

    public String getAttendeeName() {
        return attendeeName;
    }

    public void setAttendeeName(String attendeeName) {
        this.attendeeName = attendeeName;
    }

    public String getAttendeeEmail() {
        return attendeeEmail;
    }

    public void setAttendeeEmail(String attendeeEmail) {
        this.attendeeEmail = attendeeEmail;
    }

    public RegistrationStatus getStatus() {
        return status;
    }

    public void setStatus(RegistrationStatus status) {
        this.status = status;
    }

    public Integer getTicketCount() {
        return ticketCount != null ? ticketCount : 1;
    }

    public void setTicketCount(Integer ticketCount) {
        this.ticketCount = ticketCount != null ? ticketCount : 1;
    }

    public LocalDateTime getRegisteredAt() {
        return registeredAt;
    }

    public LocalDateTime getReservationExpiresAt() {
        return reservationExpiresAt;
    }

    public void setReservationExpiresAt(LocalDateTime reservationExpiresAt) {
        this.reservationExpiresAt = reservationExpiresAt;
    }

    public String getConfirmedPaymentOrderId() {
        return confirmedPaymentOrderId;
    }

    public void setConfirmedPaymentOrderId(String confirmedPaymentOrderId) {
        this.confirmedPaymentOrderId = confirmedPaymentOrderId;
    }
}
