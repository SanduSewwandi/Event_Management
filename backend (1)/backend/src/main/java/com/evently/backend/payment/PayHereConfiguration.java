package com.evently.backend.payment;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class PayHereConfiguration {
    private static final Logger logger = LoggerFactory.getLogger(PayHereConfiguration.class);

    private final String merchantId;
    private final String merchantSecret;
    private final String mode;
    private final String notifyUrl;
    private final String returnUrl;
    private final String cancelUrl;

    public PayHereConfiguration(
            @Value("${evently.payhere.merchant-id:}") String merchantId,
            @Value("${evently.payhere.merchant-secret:}") String merchantSecret,
            @Value("${evently.payhere.mode:sandbox}") String mode,
            @Value("${evently.payhere.notify-url:}") String notifyUrl,
            @Value("${evently.payhere.return-url:}") String returnUrl,
            @Value("${evently.payhere.cancel-url:}") String cancelUrl
    ) {
        this.merchantId = merchantId;
        this.merchantSecret = merchantSecret;
        this.mode = mode;
        this.notifyUrl = notifyUrl;
        this.returnUrl = returnUrl;
        this.cancelUrl = cancelUrl;
    }

    @PostConstruct
    void validateConfiguration() {
        if (!isConfigured() && hasAnySetting()) {
            logger.warn("PayHere checkout is disabled because its configuration is incomplete or invalid.");
        }
    }

    public boolean isConfigured() {
        boolean validMode = mode.equalsIgnoreCase("sandbox") || mode.equalsIgnoreCase("live");
        boolean secureNotifyUrl = notifyUrl.startsWith("https://");
        boolean secureLiveRedirects = !mode.equalsIgnoreCase("live")
                || (returnUrl.startsWith("https://") && cancelUrl.startsWith("https://"));
        return validMode
                && !merchantId.isBlank()
                && !merchantSecret.isBlank()
                && secureNotifyUrl
                && secureLiveRedirects
                && !returnUrl.isBlank()
                && !cancelUrl.isBlank();
    }

    public String getMerchantId() { return merchantId; }
    public String getMerchantSecret() { return merchantSecret; }
    public String getMode() { return mode.toLowerCase(java.util.Locale.ROOT); }
    public String getNotifyUrl() { return notifyUrl; }
    public String getReturnUrl() { return returnUrl; }
    public String getCancelUrl() { return cancelUrl; }

    public String checkoutUrl() {
        return mode.equalsIgnoreCase("live")
                ? "https://www.payhere.lk/pay/checkout"
                : "https://sandbox.payhere.lk/pay/checkout";
    }

    private boolean hasAnySetting() {
        return !merchantId.isBlank() || !merchantSecret.isBlank() || !notifyUrl.isBlank()
                || !returnUrl.isBlank() || !cancelUrl.isBlank();
    }
}
