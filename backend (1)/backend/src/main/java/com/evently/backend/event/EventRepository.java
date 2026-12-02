package com.evently.backend.event;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {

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
}
