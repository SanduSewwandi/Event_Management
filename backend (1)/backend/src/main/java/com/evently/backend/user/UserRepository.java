package com.evently.backend.user;

import com.evently.backend.admin.AdminDailyCountProjection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    long countByActiveTrue();
    long countByActiveFalse();
    long countByRoleIgnoreCase(String role);
    long countByRoleIgnoreCaseAndActiveTrue(String role);

    @Query(value = """
            SELECT CAST(created_at AS DATE) AS day, COUNT(*) AS count
            FROM users
            WHERE created_at >= :from AND created_at < :to
            GROUP BY CAST(created_at AS DATE)
            ORDER BY day
            """, nativeQuery = true)
    List<AdminDailyCountProjection> countUsersCreatedByDay(
            @Param("from") LocalDateTime from,
            @Param("to") LocalDateTime to
    );

    @Modifying
    @Transactional
    @Query(value = """
            INSERT INTO users (full_name, email, password_hash, role, created_at)
            VALUES (:fullName, :email, :passwordHash, :role, CURRENT_TIMESTAMP)
            ON CONFLICT (email) DO NOTHING
            """, nativeQuery = true)
    int insertIfEmailAbsent(
            @Param("fullName") String fullName,
            @Param("email") String email,
            @Param("passwordHash") String passwordHash,
            @Param("role") String role
    );

    Optional<User> findFirstByRoleIgnoreCaseOrderByIdAsc(String role);
}
