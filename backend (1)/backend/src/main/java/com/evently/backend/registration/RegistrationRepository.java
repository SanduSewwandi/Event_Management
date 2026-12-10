package com.evently.backend.registration;

import com.evently.backend.admin.AdminDailyCountProjection;
import com.evently.backend.admin.AdminOrganizerActivityProjection;
import com.evently.backend.admin.AdminPopularEventProjection;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RegistrationRepository extends JpaRepository<Registration, Long>, JpaSpecificationExecutor<Registration> {

    @Override
    @EntityGraph(attributePaths = "event")
    Page<Registration> findAll(Specification<Registration> spec, Pageable pageable);

    @Query(value = """
            SELECT CAST(registered_at AS DATE) AS day, COUNT(*) AS count
            FROM registrations
            WHERE registered_at >= :from AND registered_at < :to
            GROUP BY CAST(registered_at AS DATE)
            ORDER BY day
            """, nativeQuery = true)
    List<AdminDailyCountProjection> countRegistrationsByDay(
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );

    @Query(value = """
            SELECT e.id AS "eventId", e.title AS "eventTitle",
                   COUNT(r.id) AS "registrationCount",
                   COALESCE(SUM(r.ticket_count), 0) AS "ticketCount"
            FROM registrations r
            JOIN events e ON e.id = r.event_id
            WHERE r.status = 'CONFIRMED' AND r.registered_at >= :from AND r.registered_at < :to
            GROUP BY e.id, e.title
            ORDER BY 4 DESC, 3 DESC
            LIMIT 10
            """, nativeQuery = true)
    List<AdminPopularEventProjection> findPopularEvents(
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );

    @Query(value = """
            SELECT u.id AS "organizerId", u.full_name AS "organizerName",
                   COUNT(DISTINCT e.id) AS "eventCount",
                   COUNT(r.id) AS "registrationCount"
            FROM users u
            LEFT JOIN events e ON e.organizer_id = u.id
                AND e.created_at >= :from AND e.created_at < :to
            LEFT JOIN registrations r ON r.event_id = e.id
                AND r.status = 'CONFIRMED'
                AND r.registered_at >= :from AND r.registered_at < :to
            WHERE UPPER(u.role) = 'ORGANIZER'
            GROUP BY u.id, u.full_name
            ORDER BY 3 DESC, 4 DESC
            LIMIT 10
            """, nativeQuery = true)
    List<AdminOrganizerActivityProjection> findOrganizerActivity(
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );

    long countByEventIdAndStatus(Long eventId, RegistrationStatus status);

    @Query("SELECT COALESCE(SUM(r.ticketCount), 0) FROM Registration r WHERE r.event.id = :eventId AND r.status = :status")
    long sumTicketsByEventIdAndStatus(@Param("eventId") Long eventId, @Param("status") RegistrationStatus status);

    @Query("""
            SELECT COALESCE(SUM(r.ticketCount), 0) FROM Registration r
            WHERE r.event.id = :eventId AND (
                r.status = com.evently.backend.registration.RegistrationStatus.CONFIRMED
                OR (r.status = com.evently.backend.registration.RegistrationStatus.PENDING_PAYMENT
                    AND r.reservationExpiresAt > :now)
            )
            """)
    long sumActiveSeatsByEventId(@Param("eventId") Long eventId, @Param("now") LocalDateTime now);

    @Query("""
            SELECT r.event.id AS eventId, COALESCE(SUM(r.ticketCount), 0) AS registeredCount
            FROM Registration r
            WHERE r.event.id IN :eventIds AND (
                r.status = com.evently.backend.registration.RegistrationStatus.CONFIRMED
                OR (r.status = com.evently.backend.registration.RegistrationStatus.PENDING_PAYMENT
                    AND r.reservationExpiresAt > :now)
            )
            GROUP BY r.event.id
            """)
    List<EventTicketTotal> sumActiveSeatsByEventIds(
            @Param("eventIds") List<Long> eventIds,
            @Param("now") LocalDateTime now
    );

    List<Registration> findByStatusAndReservationExpiresAtLessThanEqual(
            RegistrationStatus status,
            LocalDateTime expiresAt
    );

    @Query("""
            SELECT r.id FROM Registration r
            WHERE r.status = :status AND r.reservationExpiresAt <= :expiresAt
            """)
    List<Long> findIdsByStatusAndReservationExpiresAtLessThanEqual(
            @Param("status") RegistrationStatus status,
            @Param("expiresAt") LocalDateTime expiresAt
    );

    @Query("""
            SELECT r.event.id AS eventId, COALESCE(SUM(r.ticketCount), 0) AS registeredCount
            FROM Registration r
            WHERE r.event.id IN :eventIds AND r.status = :status
            GROUP BY r.event.id
            """)
    List<EventTicketTotal> sumTicketsByEventIdsAndStatus(
            @Param("eventIds") List<Long> eventIds,
            @Param("status") RegistrationStatus status
    );

    interface EventTicketTotal {
        Long getEventId();

        Long getRegisteredCount();
    }

    long countByEventId(Long eventId);

    Optional<Registration> findByEventIdAndAttendeeEmailIgnoreCase(Long eventId, String attendeeEmail);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT r FROM Registration r
            WHERE r.event.id = :eventId AND LOWER(r.attendeeEmail) = LOWER(:attendeeEmail)
            """)
    Optional<Registration> findByEventIdAndAttendeeEmailIgnoreCaseWithLock(
            @Param("eventId") Long eventId,
            @Param("attendeeEmail") String attendeeEmail
    );

    List<Registration> findByAttendeeUserIdOrderByRegisteredAtDesc(Long attendeeUserId);

    List<Registration> findAllByOrderByRegisteredAtDesc();

    List<Registration> findAllByStatus(RegistrationStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Registration r WHERE r.id = :id")
    Optional<Registration> findByIdWithLock(@Param("id") Long id);

    @Query("SELECT r FROM Registration r WHERE r.event.organizer.id = :organizerId ORDER BY r.registeredAt DESC")
    List<Registration> findByOrganizerIdOrderByRegisteredAtDesc(@Param("organizerId") Long organizerId);

    List<Registration> findByEventIdOrderByRegisteredAtDesc(Long eventId);

    List<Registration> findByAttendeeEmailIgnoreCaseOrderByRegisteredAtDesc(String attendeeEmail);

    @Query("SELECT COUNT(r) FROM Registration r WHERE r.event.organizer.id = :organizerId AND r.status = 'CONFIRMED'")
    long countConfirmedByOrganizerId(@Param("organizerId") Long organizerId);

    void deleteByEventId(Long eventId);
}
