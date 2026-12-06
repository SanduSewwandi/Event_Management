package com.evently.backend.registration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class RegistrationClaimEmailSender {

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final String smtpHost;
    private final boolean mailEnabled;
    private final int tokenTtlMinutes;

    public RegistrationClaimEmailSender(
            JavaMailSender mailSender,
            @Value("${evently.mail.from}") String fromAddress,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${evently.mail.enabled:false}") boolean mailEnabled,
            @Value("${evently.registration-claim.token-ttl-minutes:15}") int tokenTtlMinutes) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.smtpHost = smtpHost;
        this.mailEnabled = mailEnabled;
        this.tokenTtlMinutes = tokenTtlMinutes;
    }

    public void sendClaimToken(String recipient, String token) {
        if (!mailEnabled || smtpHost.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email verification is not configured."
            );
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(recipient);
        message.setSubject("Verify your Evently registration");
        message.setText(
                "Use this verification token to claim your Evently registration:\n\n"
                        + token
                        + "\n\nThe token expires in "
                        + tokenTtlMinutes
                        + " minutes and can be used only once. Submit it to "
                        + "POST /api/registrations/claim/verify while signed in to the account "
                        + "that requested this email."
        );
        mailSender.send(message);
    }
}
