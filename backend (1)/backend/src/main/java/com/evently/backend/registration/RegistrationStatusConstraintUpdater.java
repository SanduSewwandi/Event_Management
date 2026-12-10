package com.evently.backend.registration;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class RegistrationStatusConstraintUpdater implements ApplicationRunner {
    private static final String CONSTRAINT_NAME = "registrations_status_check";

    private final JdbcTemplate jdbcTemplate;

    public RegistrationStatusConstraintUpdater(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String definition = jdbcTemplate.query(
                """
                SELECT pg_get_constraintdef(oid)
                FROM pg_constraint
                WHERE conrelid = 'registrations'::regclass AND conname = ?
                """,
                resultSet -> resultSet.next() ? resultSet.getString(1) : null,
                CONSTRAINT_NAME
        );
        if (definition != null
                && definition.contains("PENDING_PAYMENT")
                && definition.contains("EXPIRED")) {
            return;
        }

        jdbcTemplate.execute("ALTER TABLE registrations DROP CONSTRAINT IF EXISTS " + CONSTRAINT_NAME);
        jdbcTemplate.execute("""
                ALTER TABLE registrations ADD CONSTRAINT registrations_status_check
                CHECK (status IN ('CONFIRMED', 'CANCELLED', 'PENDING_PAYMENT', 'EXPIRED'))
                """);
    }
}
