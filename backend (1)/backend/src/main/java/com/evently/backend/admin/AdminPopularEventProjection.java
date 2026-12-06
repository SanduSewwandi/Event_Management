package com.evently.backend.admin;

public interface AdminPopularEventProjection {
    Long getEventId();
    String getEventTitle();
    Long getRegistrationCount();
    Long getTicketCount();
}
