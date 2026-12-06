package com.evently.backend.event;

import com.evently.backend.admin.AdminDailyCountProjection;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface EventRepository extends JpaRepository<Event, Long>, JpaSpecificationExecutor<Event> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM Event e WHERE e.id = :id")
    Optional<Event> findByIdWithLock(@Param("id") Long id);

    List<Event> findAllByOrderByStartDateTimeAsc();

    List<Event> findByCategoryOrderByStartDateTimeAsc(EventCategory category);

    List<Event> findByStatusOrderByStartDateTimeAsc(EventStatus status);

    List<Event> findByCategoryAndStatusOrderByStartDateTimeAsc(EventCategory category, EventStatus status);

    List<Event> findByOrganizerIdOrderByStartDateTimeDesc(Long organizerId);

    List<Event> findByOrganizerIdAndStatusOrderByStartDateTimeDesc(Long organizerId, EventStatus status);

    long countByOrganizerId(Long organizerId);
    long countByOrganizerIdAndStatus(Long organizerId, EventStatus status);
    long countByStatus(EventStatus status);

    @Query(value = """
            SELECT CAST(created_at AS DATE) AS day, COUNT(*) AS count
            FROM events
            WHERE created_at >= :from AND created_at < :to
            GROUP BY CAST(created_at AS DATE)
            ORDER BY day
            """, nativeQuery = true)
    List<AdminDailyCountProjection> countEventsCreatedByDay(
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );
}
