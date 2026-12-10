package com.evently.backend.payment.dto;

import java.util.Map;

public record PaymentInitiationResponse(
        String paymentId,
        Long registrationId,
        String checkoutUrl,
        Map<String, String> checkoutFields
) {}
