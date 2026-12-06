package com.evently.backend.user;

import com.evently.backend.admin.PlatformSettingRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;

@Component
public class TemporaryAdminPasswordResetter implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(TemporaryAdminPasswordResetter.class);
    static final String TARGET_EMAIL = "admin123@gmail.com";
    static final long TARGET_USER_ID = 1121L;
    private static final String RESET_MARKER_KEY = "temporary_admin_password_reset_1121";
    private static final int MIN_PASSWORD_LENGTH = 12;
    private static final int MAX_BCRYPT_PASSWORD_BYTES = 72;

    private final UserRepository userRepository;
    private final UserSessionRepository userSessionRepository;
    private final PlatformSettingRepository platformSettingRepository;
    private final PasswordEncoder passwordEncoder;
    private String resetPassword;

    public TemporaryAdminPasswordResetter(
            UserRepository userRepository,
            UserSessionRepository userSessionRepository,
            PlatformSettingRepository platformSettingRepository,
            PasswordEncoder passwordEncoder,
            @Value("${EVENTLY_ADMIN_RESET_PASSWORD:}") String resetPassword
    ) {
        this.userRepository = userRepository;
        this.userSessionRepository = userSessionRepository;
        this.platformSettingRepository = platformSettingRepository;
        this.passwordEncoder = passwordEncoder;
        this.resetPassword = resetPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String password = resetPassword;
        resetPassword = null;
        if (password == null || password.isEmpty()) {
            return;
        }
        validatePassword(password);

        User admin = userRepository.findByEmailIgnoreCase(TARGET_EMAIL)
                .orElseThrow(() -> new IllegalStateException("The designated Admin account was not found."));
        if (!TARGET_EMAIL.equals(admin.getEmail())
                || !Long.valueOf(TARGET_USER_ID).equals(admin.getId())
                || !UserRole.ADMIN.equalsIgnoreCase(admin.getRole())) {
            throw new IllegalStateException("The designated Admin account identity does not match.");
        }
        if (platformSettingRepository.claimOneTimeReset(RESET_MARKER_KEY) == 0) {
            log.info("The one-time password reset for the designated Admin account was already used.");
            return;
        }

        admin.setPasswordHash(passwordEncoder.encode(password));
        userRepository.save(admin);
        userSessionRepository.deleteByUserId(TARGET_USER_ID);
        log.info("Temporary password reset completed for the designated Admin account.");
    }

    private void validatePassword(String password) {
        if (!StringUtils.hasText(password)
                || password.length() < MIN_PASSWORD_LENGTH
                || password.getBytes(StandardCharsets.UTF_8).length > MAX_BCRYPT_PASSWORD_BYTES) {
            throw new IllegalArgumentException(
                    "Temporary Admin password must be at least 12 characters and no more than 72 UTF-8 bytes."
            );
        }
    }
}
