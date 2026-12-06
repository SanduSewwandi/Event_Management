package com.evently.backend.user;

import com.evently.backend.admin.PlatformSettingRepository;
import com.evently.backend.user.dto.LoginRequest;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class TemporaryAdminPasswordResetterTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final UserSessionRepository userSessionRepository = mock(UserSessionRepository.class);
    private final PlatformSettingRepository platformSettingRepository = mock(PlatformSettingRepository.class);
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @Test
    void resetsOnlyDesignatedAdminAndOldPasswordNoLongerAuthenticates() {
        String oldPassword = "Old-" + UUID.randomUUID() + "-Password!";
        String newPassword = "New-" + UUID.randomUUID() + "-Password!";
        User admin = designatedAdmin(passwordEncoder.encode(oldPassword));
        when(userRepository.findByEmailIgnoreCase(TemporaryAdminPasswordResetter.TARGET_EMAIL))
                .thenReturn(Optional.of(admin));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(platformSettingRepository.claimOneTimeReset(anyString())).thenReturn(1, 0);

        new TemporaryAdminPasswordResetter(
                userRepository,
                userSessionRepository,
                platformSettingRepository,
                passwordEncoder,
                newPassword
        ).run(new DefaultApplicationArguments(new String[0]));

        assertTrue(passwordEncoder.matches(newPassword, admin.getPasswordHash()));
        assertFalse(passwordEncoder.matches(oldPassword, admin.getPasswordHash()));
        assertEquals(TemporaryAdminPasswordResetter.TARGET_USER_ID, admin.getId());
        assertEquals(UserRole.ADMIN, admin.getRole());
        verify(userSessionRepository).deleteByUserId(TemporaryAdminPasswordResetter.TARGET_USER_ID);

        String currentHash = admin.getPasswordHash();
        new TemporaryAdminPasswordResetter(
                userRepository,
                userSessionRepository,
                platformSettingRepository,
                passwordEncoder,
                "Another-" + UUID.randomUUID() + "-Password!"
        ).run(new DefaultApplicationArguments(new String[0]));
        assertEquals(currentHash, admin.getPasswordHash());
        verify(platformSettingRepository, times(2)).claimOneTimeReset(anyString());

        AuthService authService = new AuthService(userRepository, userSessionRepository, passwordEncoder);
        when(userRepository.findByEmailIgnoreCase(TemporaryAdminPasswordResetter.TARGET_EMAIL))
                .thenReturn(Optional.of(admin));
        ResponseStatusException oldLogin = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(new LoginRequest(TemporaryAdminPasswordResetter.TARGET_EMAIL, oldPassword))
        );
        assertEquals(401, oldLogin.getStatusCode().value());
        assertEquals(
                UserRole.ADMIN,
                authService.login(new LoginRequest(TemporaryAdminPasswordResetter.TARGET_EMAIL, newPassword)).role()
        );
    }

    @Test
    void refusesToResetWhenEmailDoesNotMatchExactly() {
        User wrongEmail = designatedAdmin(passwordEncoder.encode("Old-" + UUID.randomUUID() + "-Password!"));
        wrongEmail.setEmail("Admin123@gmail.com");
        when(userRepository.findByEmailIgnoreCase(TemporaryAdminPasswordResetter.TARGET_EMAIL))
                .thenReturn(Optional.of(wrongEmail));

        TemporaryAdminPasswordResetter resetter = new TemporaryAdminPasswordResetter(
                userRepository,
                userSessionRepository,
                platformSettingRepository,
                passwordEncoder,
                "New-" + UUID.randomUUID() + "-Password!"
        );

        assertThrows(IllegalStateException.class,
                () -> resetter.run(new DefaultApplicationArguments(new String[0])));
        verify(userRepository, never()).save(any(User.class));
        verify(platformSettingRepository, never()).claimOneTimeReset(anyString());
        verify(userSessionRepository, never()).deleteByUserId(anyLong());
    }

    @Test
    void refusesToResetAnAccountWithAnotherUserId() {
        String oldPassword = "Old-" + UUID.randomUUID() + "-Password!";
        User wrongId = designatedAdmin(passwordEncoder.encode(oldPassword));
        ReflectionTestUtils.setField(wrongId, "id", TemporaryAdminPasswordResetter.TARGET_USER_ID + 1);
        when(userRepository.findByEmailIgnoreCase(TemporaryAdminPasswordResetter.TARGET_EMAIL))
                .thenReturn(Optional.of(wrongId));

        TemporaryAdminPasswordResetter resetter = new TemporaryAdminPasswordResetter(
                userRepository,
                userSessionRepository,
                platformSettingRepository,
                passwordEncoder,
                "New-" + UUID.randomUUID() + "-Password!"
        );

        assertThrows(IllegalStateException.class,
                () -> resetter.run(new DefaultApplicationArguments(new String[0])));
        assertEquals(UserRole.ADMIN, wrongId.getRole());
        assertTrue(passwordEncoder.matches(oldPassword, wrongId.getPasswordHash()));
        verify(userRepository, never()).save(any(User.class));
        verify(platformSettingRepository, never()).claimOneTimeReset(anyString());
    }

    private User designatedAdmin(String passwordHash) {
        User admin = new User("Existing Admin", TemporaryAdminPasswordResetter.TARGET_EMAIL, passwordHash, UserRole.ADMIN);
        ReflectionTestUtils.setField(admin, "id", TemporaryAdminPasswordResetter.TARGET_USER_ID);
        return admin;
    }
}
