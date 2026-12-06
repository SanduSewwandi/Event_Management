package com.evently.backend.admin;

public interface AdminOrganizerActivityProjection {
    Long getOrganizerId();
    String getOrganizerName();
    Long getEventCount();
    Long getRegistrationCount();
}
