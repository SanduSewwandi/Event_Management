package com.evently.backend.user;

import com.evently.backend.user.dto.RegisterRequest;
import jakarta.validation.Validator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Component
public class InitialAdminProvisioner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(InitialAdminProvisioner.class);
    private static final int MIN_PASSWORD_LENGTH = 12;
    private static final int MAX_BCRYPT_PASSWORD_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Validator validator;
    private final String initialAdminEmail;
    private final String initialAdminPassword;

    public InitialAdminProvisioner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            Validator validator,
            @Value("${evently.initial-admin.email:}") String initialAdminEmail,
            @Value("${evently.initial-admin.password:}") String initialAdminPassword
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.validator = validator;
        this.initialAdminEmail = initialAdminEmail;
        this.initialAdminPassword = initialAdminPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        boolean hasEmail = StringUtils.hasText(initialAdminEmail);
        boolean hasPassword = StringUtils.hasText(initialAdminPassword);

        if (!hasEmail && !hasPassword) {
            log.info("Initial Admin provisioning is not configured; no account was created.");
            return;
        }
        if (!hasEmail || !hasPassword) {
            throw new IllegalStateException(
                    "EVENTLY_INITIAL_ADMIN_EMAIL and EVENTLY_INITIAL_ADMIN_PASSWORD must be configured together."
            );
        }

        provision(initialAdminEmail, initialAdminPassword);
    }

    void provision(String email, String password) {
        if (!StringUtils.hasText(email)) {
            throw new IllegalArgumentException("Initial Admin email must not be blank.");
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (normalizedEmail.length() > 150
                || !validator.validateValue(RegisterRequest.class, "email", normalizedEmail).isEmpty()) {
            throw new IllegalArgumentException("EVENTLY_INITIAL_ADMIN_EMAIL must be a valid email address.");
        }

        if (!StringUtils.hasText(password)
                || password.length() < MIN_PASSWORD_LENGTH
                || password.getBytes(StandardCharsets.UTF_8).length > MAX_BCRYPT_PASSWORD_BYTES) {
            throw new IllegalArgumentException(
                    "EVENTLY_INITIAL_ADMIN_PASSWORD must be at least 12 characters and no more than 72 UTF-8 bytes."
            );
        }

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            log.info("Initial Admin provisioning skipped because the configured account already exists.");
            return;
        }

        int inserted = userRepository.insertIfEmailAbsent(
                "Initial Administrator",
                normalizedEmail,
                passwordEncoder.encode(password),
                UserRole.ADMIN
        );
        if (inserted == 0) {
            log.info("Initial Admin account was created by another application instance; no duplicate was added.");
        } else {
            log.info("Initial Admin account provisioned.");
        }
    }
}
