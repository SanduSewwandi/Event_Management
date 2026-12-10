package com.evently.backend.event;

import com.evently.backend.user.User;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "events")
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, length = 3000)
    private String description;

    @Column(name = "start_date_time", nullable = false)
    private LocalDateTime startDateTime;

    @Column(name = "end_date_time")
    private LocalDateTime endDateTime;

    @Column(nullable = false)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", length = 20)
    private EventType eventType = EventType.PHYSICAL;

    @Column(name = "online_meeting_link", length = 500)
    private String onlineMeetingLink;

    @Column(name = "poster_url", length = 1000)
    private String posterUrl;

    @Column(name = "ticket_price", precision = 10, scale = 2)
    private BigDecimal ticketPrice;

    @Column(name = "ticket_currency", length = 3)
    private String ticketCurrency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EventCategory category;

    @Column(nullable = false)
    private Integer capacity;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private EventStatus status = EventStatus.PUBLISHED;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "organizer_id")
    private User organizer;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Event() {}

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
        if (status == null) {
            status = EventStatus.PUBLISHED;
        }
        if (eventType == null) {
            eventType = EventType.PHYSICAL;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public LocalDateTime getStartDateTime() { return startDateTime; }
    public LocalDateTime getEndDateTime() { return endDateTime; }
    public String getLocation() { return location; }
    public EventType getEventType() { return eventType != null ? eventType : EventType.PHYSICAL; }
    public String getOnlineMeetingLink() { return onlineMeetingLink; }
    public String getPosterUrl() { return posterUrl; }
    public BigDecimal getTicketPrice() { return ticketPrice; }
    public String getTicketCurrency() { return ticketCurrency; }
    public EventCategory getCategory() { return category; }
    public Integer getCapacity() { return capacity; }
    public EventStatus getStatus() { return status != null ? status : EventStatus.PUBLISHED; }
    public User getOrganizer() { return organizer; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public void setTitle(String title) { this.title = title; }
    public void setDescription(String description) { this.description = description; }
    public void setStartDateTime(LocalDateTime startDateTime) { this.startDateTime = startDateTime; }
    public void setEndDateTime(LocalDateTime endDateTime) { this.endDateTime = endDateTime; }
    public void setLocation(String location) { this.location = location; }
    public void setEventType(EventType eventType) { this.eventType = eventType; }
    public void setOnlineMeetingLink(String onlineMeetingLink) { this.onlineMeetingLink = onlineMeetingLink; }
    public void setPosterUrl(String posterUrl) { this.posterUrl = posterUrl; }
    public void setTicketPrice(BigDecimal ticketPrice) { this.ticketPrice = ticketPrice; }
    public void setTicketCurrency(String ticketCurrency) { this.ticketCurrency = ticketCurrency; }
    public void setCategory(EventCategory category) { this.category = category; }
    public void setCapacity(Integer capacity) { this.capacity = capacity; }
    public void setStatus(EventStatus status) { this.status = status; }
    public void setOrganizer(User organizer) { this.organizer = organizer; }
}