package com.evently.backend.payment;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

public final class PayHereHash {
    private PayHereHash() {}

    public static String checkoutHash(String merchantId, String orderId, String amount, String currency, String merchantSecret) {
        return md5(merchantId + orderId + amount + currency + md5(merchantSecret).toUpperCase(Locale.ROOT))
                .toUpperCase(Locale.ROOT);
    }

    public static String notificationHash(
            String merchantId,
            String orderId,
            String amount,
            String currency,
            String statusCode,
            String merchantSecret
    ) {
        return md5(merchantId + orderId + amount + currency + statusCode
                + md5(merchantSecret).toUpperCase(Locale.ROOT)).toUpperCase(Locale.ROOT);
    }

    public static boolean matches(String expected, String provided) {
        if (expected == null || provided == null) return false;
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.US_ASCII),
                provided.getBytes(StandardCharsets.US_ASCII)
        );
    }

    private static String md5(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("MD5").digest(value.getBytes(StandardCharsets.UTF_8))
            );
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("MD5 is unavailable", exception);
        }
    }
}
