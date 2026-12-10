package com.evently.backend.ticket;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EventTicketRepository extends JpaRepository<EventTicket, Long> {

    List<EventTicket> findByRegistration_AttendeeUser_IdOrderByIssuedAtDesc(Long userId);

    Optional<EventTicket> findByIdAndRegistration_AttendeeUser_Id(Long id, Long userId);

    @Query("""
            SELECT t.id AS id, t.registration.id AS registrationId, t.event.id AS eventId
            FROM EventTicket t WHERE t.ticketTokenHash = :tokenHash
            """)
    Optional<TicketLookup> findLookupByTokenHash(@Param("tokenHash") String tokenHash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM EventTicket t WHERE t.id = :id")
    Optional<EventTicket> findByIdWithLock(@Param("id") Long id);

    List<EventTicket> findByRegistration_Id(Long registrationId);

    List<EventTicket> findByEvent_IdAndStatusOrderByCheckedInAtDesc(
            Long eventId,
            EventTicketStatus status
    );

    long countByEvent_IdAndStatus(Long eventId, EventTicketStatus status);

    @Query("""
            SELECT COUNT(t) FROM EventTicket t
            WHERE t.registration.id = :registrationId AND t.status = :status
            """)
    long countByRegistrationAndStatus(
            @Param("registrationId") Long registrationId,
            @Param("status") EventTicketStatus status
    );

    void deleteByEvent_Id(Long eventId);

    interface TicketLookup {
        Long getId();

        Long getRegistrationId();

        Long getEventId();
    }
}
