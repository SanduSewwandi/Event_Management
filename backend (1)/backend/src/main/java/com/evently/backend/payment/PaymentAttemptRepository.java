package com.evently.backend.payment;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentAttemptRepository extends JpaRepository<PaymentAttempt, Long>, JpaSpecificationExecutor<PaymentAttempt> {

    @Override
    @EntityGraph(attributePaths = {"registration", "registration.event"})
    Page<PaymentAttempt> findAll(Specification<PaymentAttempt> spec, Pageable pageable);

    @Query("""
            SELECT p.id AS id, p.registration.id AS registrationId
            FROM PaymentAttempt p WHERE p.merchantOrderId = :merchantOrderId
            """)
    Optional<PaymentLookup> findLookupByMerchantOrderId(@Param("merchantOrderId") String merchantOrderId);

    Optional<PaymentAttempt> findByPublicIdAndRegistration_AttendeeUser_Id(
            String publicId,
            Long userId
    );

    Optional<PaymentAttempt> findByPublicId(String publicId);

    List<PaymentAttempt> findByRegistration_IdOrderByCreatedAtDesc(Long registrationId);

    List<PaymentAttempt> findByRegistration_IdOrderByIdDesc(Long registrationId);

    Optional<PaymentAttempt> findTopByRegistration_IdOrderByCreatedAtDesc(Long registrationId);

    Optional<PaymentAttempt> findFirstByRegistration_IdOrderByIdDesc(Long registrationId);

    boolean existsByPayherePaymentId(String payherePaymentId);

    @Query("SELECT COUNT(p) FROM PaymentAttempt p WHERE p.registration.event.id = :eventId")
    long countByEventId(@Param("eventId") Long eventId);

    @Modifying
    @Transactional
    @Query("DELETE FROM PaymentAttempt p WHERE p.registration.id = :registrationId")
    void deleteByRegistrationId(@Param("registrationId") Long registrationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PaymentAttempt p WHERE p.id = :id")
    Optional<PaymentAttempt> findByIdWithLock(@Param("id") Long id);

    interface PaymentLookup {
        Long getId();

        Long getRegistrationId();
    }
}
