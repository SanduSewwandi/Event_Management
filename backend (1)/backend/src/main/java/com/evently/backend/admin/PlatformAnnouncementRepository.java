package com.evently.backend.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlatformAnnouncementRepository extends JpaRepository<PlatformAnnouncement, Long> {
    List<PlatformAnnouncement> findByEnabledTrueOrderByCreatedAtDesc();
    List<PlatformAnnouncement> findAllByOrderByCreatedAtDesc();
}
