package com.evently.backend.ticket;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class TicketTokenCryptographyTest {

    @Test
    void tokenIsRandomAndAuthenticatedCiphertextRoundTrips() {
        TicketTokenCryptography cryptography = new TicketTokenCryptography(
                Base64.getEncoder().encodeToString(new byte[32])
        );

        String first = cryptography.generateToken();
        String second = cryptography.generateToken();
        String encrypted = cryptography.encrypt(first);

        assertNotEquals(first, second);
        assertEquals(first, cryptography.decrypt(encrypted));
        assertEquals(64, cryptography.hash(first).length());
        assertNotEquals(first, cryptography.hash(first));
    }

    @Test
    void requiresAValidEncryptionKeyWhenEncrypting() {
        TicketTokenCryptography cryptography = new TicketTokenCryptography("");
        assertThrows(IllegalStateException.class, () -> cryptography.encrypt("opaque-ticket-token"));
    }
}
