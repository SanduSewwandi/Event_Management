package com.evently.backend.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrganizerRequestRepository extends JpaRepository<OrganizerRequest, Long> {
    List<OrganizerRequest> findByUserIdOrderByRequestedAtDesc(Long userId);
    Optional<OrganizerRequest> findFirstByUserIdAndStatus(Long userId, OrganizerRequestStatus status);
    Optional<OrganizerRequest> findFirstByUserIdOrderByRequestedAtDesc(Long userId);
    boolean existsByUserIdAndStatus(Long userId, OrganizerRequestStatus status);
    List<OrganizerRequest> findAllByOrderByRequestedAtDesc();
    List<OrganizerRequest> findByStatusOrderByRequestedAtDesc(OrganizerRequestStatus status);
    Page<OrganizerRequest> findAllByOrderByRequestedAtDesc(Pageable pageable);
    Page<OrganizerRequest> findByStatusOrderByRequestedAtDesc(
            OrganizerRequestStatus status,
            Pageable pageable
    );
    long countByStatus(OrganizerRequestStatus status);
}
