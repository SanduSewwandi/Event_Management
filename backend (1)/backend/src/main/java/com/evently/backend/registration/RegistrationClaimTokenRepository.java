package com.evently.backend.registration;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface RegistrationClaimTokenRepository
        extends JpaRepository<RegistrationClaimToken, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM RegistrationClaimToken t WHERE t.tokenHash = :tokenHash")
    Optional<RegistrationClaimToken> findByTokenHashForUpdate(
            @Param("tokenHash") String tokenHash);

    Optional<RegistrationClaimToken> findByTokenHash(String tokenHash);

    boolean existsByRegistration_IdAndClaimant_IdAndExpiresAtAfter(
            Long registrationId,
            Long claimantId,
            LocalDateTime expiresAt);

    Optional<RegistrationClaimToken> findByRegistration_IdAndClaimant_Id(
            Long registrationId,
            Long claimantId);

    void deleteByRegistration_Id(Long registrationId);

    void deleteByRegistration_Event_Id(Long eventId);

    @Modifying
    @Transactional
    @Query("DELETE FROM RegistrationClaimToken t WHERE t.expiresAt <= :now")
    int deleteExpiredBefore(@Param("now") LocalDateTime now);
}
