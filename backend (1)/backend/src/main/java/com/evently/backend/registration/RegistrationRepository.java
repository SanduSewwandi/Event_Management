package com.evently.backend.registration;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RegistrationRepository extends JpaRepository<Registration, Long> {

    long countByEventIdAndStatus(Long eventId, RegistrationStatus status);

    @Query("SELECT COALESCE(SUM(r.ticketCount), 0) FROM Registration r WHERE r.event.id = :eventId AND r.status = :status")
    long sumTicketsByEventIdAndStatus(@Param("eventId") Long eventId, @Param("status") RegistrationStatus status);

    long countByEventId(Long eventId);

    Optional<Registration> findByEventIdAndAttendeeEmailIgnoreCase(Long eventId, String attendeeEmail);

    List<Registration> findAllByOrderByRegisteredAtDesc();

    List<Registration> findByEventIdOrderByRegisteredAtDesc(Long eventId);

    List<Registration> findByAttendeeEmailIgnoreCaseOrderByRegisteredAtDesc(String attendeeEmail);

    @Query("SELECT COUNT(r) FROM Registration r WHERE r.event.organizer.id = :organizerId AND r.status = 'CONFIRMED'")
    long countConfirmedByOrganizerId(@Param("organizerId") Long organizerId);

    void deleteByEventId(Long eventId);
}
