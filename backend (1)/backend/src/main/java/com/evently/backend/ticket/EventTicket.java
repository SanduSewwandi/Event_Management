package com.evently.backend.ticket;

import com.evently.backend.event.Event;
import com.evently.backend.registration.Registration;
import com.evently.backend.user.User;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "event_tickets",
        indexes = {
                @Index(name = "idx_event_tickets_registration", columnList = "registration_id"),
                @Index(name = "idx_event_tickets_event_status", columnList = "event_id,ticket_status"),
                @Index(name = "idx_event_tickets_checked_in_at", columnList = "checked_in_at")
        },
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_event_tickets_token_hash", columnNames = "ticket_token_hash")
        }
)
public class EventTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "registration_id", nullable = false)
    private Registration registration;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @Column(name = "ticket_token_hash", nullable = false, length = 64)
    private String ticketTokenHash;

    @Column(name = "ticket_token_ciphertext", nullable = false, length = 256)
    private String ticketTokenCiphertext;

    @Enumerated(EnumType.STRING)
    @Column(name = "ticket_status", nullable = false, length = 20)
    private EventTicketStatus status = EventTicketStatus.ACTIVE;

    @Column(name = "issued_at", nullable = false, updatable = false)
    private LocalDateTime issuedAt;

    @Column(name = "checked_in_at")
    private LocalDateTime checkedInAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checked_in_by")
    private User checkedInBy;

    protected EventTicket() {
    }

    public EventTicket(
            Registration registration,
            Event event,
            String ticketTokenHash,
            String ticketTokenCiphertext) {
        this.registration = registration;
        this.event = event;
        this.ticketTokenHash = ticketTokenHash;
        this.ticketTokenCiphertext = ticketTokenCiphertext;
    }

    @PrePersist
    protected void onCreate() {
        if (issuedAt == null) {
            issuedAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Registration getRegistration() {
        return registration;
    }

    public Event getEvent() {
        return event;
    }

    public String getTicketTokenHash() {
        return ticketTokenHash;
    }

    public String getTicketTokenCiphertext() {
        return ticketTokenCiphertext;
    }

    public EventTicketStatus getStatus() {
        return status;
    }

    public void setStatus(EventTicketStatus status) {
        this.status = status;
    }

    public LocalDateTime getIssuedAt() {
        return issuedAt;
    }

    public LocalDateTime getCheckedInAt() {
        return checkedInAt;
    }

    public void setCheckedInAt(LocalDateTime checkedInAt) {
        this.checkedInAt = checkedInAt;
    }

    public User getCheckedInBy() {
        return checkedInBy;
    }

    public void setCheckedInBy(User checkedInBy) {
        this.checkedInBy = checkedInBy;
    }
}
