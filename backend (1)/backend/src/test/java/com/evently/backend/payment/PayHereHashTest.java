package com.evently.backend.payment;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PayHereHashTest {
    @Test
    void matchesPayHereSandboxFormulaVectors() {
        assertEquals(
                "AA1D09F3A65D7AEA946AAA5B33684893",
                PayHereHash.checkoutHash("1212345", "Order123", "1500.00", "LKR", "sandbox-secret")
        );
        assertEquals(
                "7F1694BCE18AEA07F3CB7AA6865975AC",
                PayHereHash.notificationHash("1212345", "Order123", "1500.00", "LKR", "2", "sandbox-secret")
        );
    }

    @Test
    void comparesNotificationHashesWithoutCaseOrLengthFallbacks() {
        assertTrue(PayHereHash.matches("AABB", "AABB"));
        assertFalse(PayHereHash.matches("AABB", "aabb"));
        assertFalse(PayHereHash.matches("AABB", "AAB"));
        assertFalse(PayHereHash.matches("AABB", null));
    }
}
