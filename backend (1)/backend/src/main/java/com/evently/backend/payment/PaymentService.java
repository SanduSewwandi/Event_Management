package com.evently.backend.payment;

import com.evently.backend.admin.PlatformSettingsService;
import com.evently.backend.event.Event;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.payment.dto.PaymentInitiationRequest;
import com.evently.backend.payment.dto.PaymentInitiationResponse;
import com.evently.backend.payment.dto.PaymentStatusResponse;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.ticket.EventTicketService;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class PaymentService {
    private static final Logger logger = LoggerFactory.getLogger(PaymentService.class);

    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final PaymentAttemptRepository paymentRepository;
    private final PlatformSettingsService platformSettingsService;
    private final PayHereConfiguration configuration;
    private final EventTicketService ticketService;
    private final int reservationMinutes;

    public PaymentService(
            EventRepository eventRepository,
            RegistrationRepository registrationRepository,
            PaymentAttemptRepository paymentRepository,
            PlatformSettingsService platformSettingsService,
            PayHereConfiguration configuration,
            EventTicketService ticketService,
            @Value("${evently.payments.reservation-minutes:15}") int reservationMinutes
    ) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.paymentRepository = paymentRepository;
        this.platformSettingsService = platformSettingsService;
        this.configuration = configuration;
        this.ticketService = ticketService;
        this.reservationMinutes = Math.max(1, reservationMinutes);
    }

    @Transactional
    public PaymentInitiationResponse initiate(
            Long eventId,
            PaymentInitiationRequest request,
            User attendee
    ) {
        requireGatewayConfiguration();
        int quantity = request.ticketCount() == null ? 1 : request.ticketCount();
        int maxTickets = platformSettingsService.getMaxTicketsPerRegistration();
        if (quantity < 1 || quantity > maxTickets) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Ticket count must be between 1 and " + maxTickets + ".");
        }

        Event event = eventRepository.findByIdWithLock(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found."));
        if (event.getStatus() != EventStatus.PUBLISHED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This event is not accepting registrations.");
        }
        if (event.getTicketPrice() == null || event.getTicketPrice().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only paid events can use online checkout.");
        }
        String currency = event.getTicketCurrency() == null ? "USD" : event.getTicketCurrency();
        if (!"LKR".equalsIgnoreCase(currency)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This event has a legacy non-LKR price. Ask the organizer to update its price to LKR before accepting payments.");
        }

        String email = request.attendeeEmail().trim().toLowerCase(Locale.ROOT);
        Registration registration = registrationRepository
                .findByEventIdAndAttendeeEmailIgnoreCaseWithLock(eventId, email)
                .orElse(null);
        LocalDateTime now = LocalDateTime.now();

        if (registration != null) {
            verifyRegistrationAccess(registration, attendee);
            if (registration.getStatus() == RegistrationStatus.CONFIRMED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This email already has a confirmed registration for the event.");
            }
            if (registration.getStatus() == RegistrationStatus.PENDING_PAYMENT
                    && registration.getReservationExpiresAt() != null
                    && registration.getReservationExpiresAt().isAfter(now)) {
                if (registration.getTicketCount() != quantity) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "A payment reservation already exists for a different ticket quantity.");
                }
                PaymentAttempt latest = paymentRepository
                        .findFirstByRegistration_IdOrderByIdDesc(registration.getId())
                        .orElse(null);
                if (latest != null && latest.getStatus() == PaymentStatus.PENDING) {
                    return checkoutResponse(latest, request, event);
                }
                if (latest != null && (latest.getStatus() == PaymentStatus.SUCCESS
                        || latest.getStatus() == PaymentStatus.REVIEW_REQUIRED
                        || latest.getStatus() == PaymentStatus.CHARGEDBACK)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "This payment reservation requires support review before another checkout.");
                }
            } else if (registration.getStatus() == RegistrationStatus.CANCELLED
                    && registration.getAttendeeUser() == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A cancelled guest registration must be claimed by email verification before it can be reactivated.");
            }
        }

        boolean reusingActiveReservation = registration != null
                && registration.getStatus() == RegistrationStatus.PENDING_PAYMENT
                && registration.getReservationExpiresAt() != null
                && registration.getReservationExpiresAt().isAfter(now);
        if (!reusingActiveReservation) {
            ensureCapacity(event, quantity);
        }

        if (registration == null) {
            registration = new Registration();
            registration.setEvent(event);
            registration.setAttendeeUser(attendee);
            registration.setTicketCount(quantity);
        }
        registration.setAttendeeName(request.attendeeName().trim());
        registration.setAttendeeEmail(email);
        registration.setStatus(RegistrationStatus.PENDING_PAYMENT);
        registration.setReservationExpiresAt(now.plusMinutes(reservationMinutes));
        registration = registrationRepository.save(registration);

        BigDecimal total = event.getTicketPrice().multiply(BigDecimal.valueOf(quantity))
                .setScale(2, java.math.RoundingMode.UNNECESSARY);
        String merchantOrderId = UUID.randomUUID().toString();
        PaymentAttempt attempt = paymentRepository.save(new PaymentAttempt(
                UUID.randomUUID().toString(),
                registration,
                merchantOrderId,
                total,
                "LKR"
        ));
        return checkoutResponse(attempt, request, event);
    }

    @Transactional(readOnly = true)
    public PaymentStatusResponse getStatus(String publicId, User requester) {
        PaymentAttempt attempt = UserRole.ADMIN.equalsIgnoreCase(requester.getRole())
                ? paymentRepository.findByPublicId(publicId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found."))
                : paymentRepository.findByPublicIdAndRegistration_AttendeeUser_Id(publicId, requester.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found."));
        PaymentAttempt latest = paymentRepository.findFirstByRegistration_IdOrderByIdDesc(
                attempt.getRegistration().getId()).orElse(null);
        boolean retryAllowed = attempt.getRegistration().getStatus() == RegistrationStatus.PENDING_PAYMENT
                && latest != null
                && latest.getId().equals(attempt.getId())
                && attempt.getRegistration().getReservationExpiresAt() != null
                && attempt.getRegistration().getReservationExpiresAt().isAfter(LocalDateTime.now())
                && (attempt.getStatus() == PaymentStatus.FAILED
                    || attempt.getStatus() == PaymentStatus.CANCELLED);
        return PaymentStatusResponse.fromEntity(attempt, retryAllowed);
    }

    @Transactional(readOnly = true)
    public List<PaymentStatusResponse> getMyPayments(User requester) {
        return registrationRepository.findByAttendeeUserIdOrderByRegisteredAtDesc(requester.getId())
                .stream()
                .flatMap(registration -> paymentRepository
                        .findByRegistration_IdOrderByIdDesc(registration.getId()).stream())
                .map(attempt -> PaymentStatusResponse.fromEntity(attempt, false))
                .toList();
    }

    @Transactional
    public void processNotification(Map<String, String> fields) {
        requireGatewayConfiguration();
        String merchantId = fields.get("merchant_id");
        String orderId = fields.get("order_id");
        String paymentId = fields.get("payment_id");
        String amountText = fields.get("payhere_amount");
        String currency = fields.get("payhere_currency");
        String statusCode = fields.get("status_code");
        String signature = fields.get("md5sig");
        if (hasOversizedFields(fields)
                || merchantId == null || orderId == null || paymentId == null
                || amountText == null || currency == null || statusCode == null || signature == null
                || merchantId.isBlank() || orderId.isBlank() || paymentId.isBlank()
                || amountText.isBlank() || currency.isBlank() || statusCode.isBlank()
                || paymentId.length() > 100
                || orderId.length() > 64
                || !signature.matches("[A-Fa-f0-9]{32}")
                || !merchantId.equals(configuration.getMerchantId())) {
            throw invalidNotification();
        }

        String expectedSignature = PayHereHash.notificationHash(
                merchantId,
                orderId,
                amountText,
                currency,
                statusCode,
                configuration.getMerchantSecret()
        );
        if (!PayHereHash.matches(expectedSignature, signature)) {
            throw invalidNotification();
        }

        PaymentAttemptRepository.PaymentLookup initial = paymentRepository.findLookupByMerchantOrderId(orderId)
                .orElseThrow(this::invalidNotification);
        Registration registration = registrationRepository.findByIdWithLock(
                        initial.getRegistrationId())
                .orElseThrow(this::invalidNotification);
        PaymentAttempt attempt = paymentRepository.findByIdWithLock(initial.getId())
                .orElseThrow(this::invalidNotification);
        if (!registration.getId().equals(attempt.getRegistration().getId())
                || !attempt.getMerchantOrderId().equals(orderId)
                || registration.getEvent() == null
                || !"LKR".equals(currency)
                || !matchesAmount(amountText, attempt.getAmount())
                || !"LKR".equals(attempt.getCurrency())) {
            throw invalidNotification();
        }

        if (attempt.getPayherePaymentId() != null
                && !attempt.getPayherePaymentId().equals(paymentId)) {
            throw invalidNotification();
        }
        if (paymentRepository.existsByPayherePaymentId(paymentId)
                && !paymentId.equals(attempt.getPayherePaymentId())) {
            throw invalidNotification();
        }
        if ((attempt.getStatus() == PaymentStatus.SUCCESS
                || attempt.getStatus() == PaymentStatus.REVIEW_REQUIRED
                || attempt.getStatus() == PaymentStatus.CHARGEDBACK)
                && "2".equals(statusCode)
                && paymentId.equals(attempt.getPayherePaymentId())) {
            return;
        }
        if (attempt.getStatus() == PaymentStatus.SUCCESS
                && !"2".equals(statusCode)
                && !"-3".equals(statusCode)) {
            return;
        }
        if (attempt.getStatus() == PaymentStatus.CHARGEDBACK && !"-3".equals(statusCode)) {
            return;
        }

        attempt.setPayherePaymentId(paymentId);
        attempt.setGatewayStatusCode(statusCode);
        attempt.setPaymentMethod(safeField(fields.get("method"), 50));
        attempt.setStatusMessage(safeField(fields.get("status_message"), 255));
        attempt.setVerifiedAt(LocalDateTime.now());

        switch (statusCode) {
            case "2" -> confirmOrReview(registration, attempt);
            case "0" -> attempt.setStatus(PaymentStatus.PENDING);
            case "-1" -> attempt.setStatus(PaymentStatus.CANCELLED);
            case "-2" -> attempt.setStatus(PaymentStatus.FAILED);
            case "-3" -> processChargeback(registration, attempt);
            default -> throw invalidNotification();
        }
        paymentRepository.save(attempt);
    }

    @Scheduled(cron = "${evently.payments.cleanup-cron:0 * * * * *}")
    @Transactional
    public int expireReservations() {
        List<Long> expiredCandidates = registrationRepository
                .findIdsByStatusAndReservationExpiresAtLessThanEqual(
                        RegistrationStatus.PENDING_PAYMENT,
                        LocalDateTime.now()
                );
        int expired = 0;
        for (Long candidateId : expiredCandidates) {
            Registration registration = registrationRepository.findByIdWithLock(candidateId)
                    .orElse(null);
            if (registration == null
                    || registration.getStatus() != RegistrationStatus.PENDING_PAYMENT
                    || registration.getReservationExpiresAt() == null
                    || registration.getReservationExpiresAt().isAfter(LocalDateTime.now())) {
                continue;
            }
            registration.setStatus(RegistrationStatus.EXPIRED);
            for (PaymentAttempt existing : paymentRepository
                    .findByRegistration_IdOrderByCreatedAtDesc(registration.getId())) {
                if (existing.getStatus() == PaymentStatus.PENDING) {
                    existing.setStatus(PaymentStatus.EXPIRED);
                    existing.setStatusMessage("Payment reservation expired.");
                    paymentRepository.save(existing);
                }
            }
            registrationRepository.save(registration);
            expired++;
        }
        return expired;
    }

    private void confirmOrReview(Registration registration, PaymentAttempt attempt) {
        PaymentAttempt latest = paymentRepository
                .findFirstByRegistration_IdOrderByIdDesc(registration.getId())
                .orElse(null);
        boolean validReservation = registration.getStatus() == RegistrationStatus.PENDING_PAYMENT
                && registration.getReservationExpiresAt() != null
                && registration.getReservationExpiresAt().isAfter(LocalDateTime.now());
        if (latest == null || !latest.getId().equals(attempt.getId()) || !validReservation) {
            attempt.setStatus(PaymentStatus.REVIEW_REQUIRED);
            attempt.setStatusMessage("Verified payment requires manual review; no registration or tickets were confirmed.");
            logger.warn("Verified PayHere success requires review for payment reference {}", attempt.getPublicId());
            return;
        }
        attempt.setStatus(PaymentStatus.SUCCESS);
        attempt.setStatusMessage("Payment verified.");
        registration.setStatus(RegistrationStatus.CONFIRMED);
        registration.setReservationExpiresAt(null);
        registration.setConfirmedPaymentOrderId(attempt.getMerchantOrderId());
        registrationRepository.save(registration);
        ticketService.issueTicketsForConfirmation(registration);
    }

    private void processChargeback(Registration registration, PaymentAttempt attempt) {
        boolean paymentWasSuccessful = attempt.getStatus() == PaymentStatus.SUCCESS;
        attempt.setStatus(PaymentStatus.CHARGEDBACK);
        if (paymentWasSuccessful
                && registration.getStatus() == RegistrationStatus.CONFIRMED
                && attempt.getMerchantOrderId().equals(registration.getConfirmedPaymentOrderId())) {
            registration.setStatus(RegistrationStatus.CANCELLED);
            registration.setReservationExpiresAt(null);
            registrationRepository.save(registration);
            ticketService.voidTicketsForCancellation(registration);
        }
        attempt.setStatusMessage("Verified chargeback received; registration and tickets were invalidated for review.");
    }

    private PaymentInitiationResponse checkoutResponse(
            PaymentAttempt attempt,
            PaymentInitiationRequest request,
            Event event
    ) {
        String[] nameParts = request.attendeeName().trim().split("\\s+", 2);
        String firstName = nameParts[0];
        String lastName = nameParts.length > 1 ? nameParts[1] : nameParts[0];
        String amount = attempt.getAmount().setScale(2).toPlainString();

        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("merchant_id", configuration.getMerchantId());
        fields.put("return_url", withPaymentId(configuration.getReturnUrl(), attempt));
        fields.put("cancel_url", withPaymentId(configuration.getCancelUrl(), attempt));
        fields.put("notify_url", configuration.getNotifyUrl());
        fields.put("order_id", attempt.getMerchantOrderId());
        fields.put("items", "Evently: " + event.getTitle());
        fields.put("currency", "LKR");
        fields.put("amount", amount);
        fields.put("first_name", firstName);
        fields.put("last_name", lastName);
        fields.put("email", request.attendeeEmail().trim());
        fields.put("phone", request.phone().trim());
        fields.put("address", request.address().trim());
        fields.put("city", request.city().trim());
        fields.put("country", request.country().trim());
        fields.put("hash", PayHereHash.checkoutHash(
                configuration.getMerchantId(),
                attempt.getMerchantOrderId(),
                amount,
                "LKR",
                configuration.getMerchantSecret()
        ));
        return new PaymentInitiationResponse(
                attempt.getPublicId(),
                attempt.getRegistration().getId(),
                configuration.checkoutUrl(),
                Map.copyOf(fields)
        );
    }

    private void ensureCapacity(Event event, int quantity) {
        long reserved = registrationRepository.sumActiveSeatsByEventId(event.getId(), LocalDateTime.now());
        long available = event.getCapacity() - reserved;
        if (available < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, available <= 0
                    ? "This event is fully booked."
                    : "Not enough seats available. Remaining seats: " + available + ", requested: " + quantity + ".");
        }
    }

    private void verifyRegistrationAccess(Registration registration, User attendee) {
        if (attendee == null && registration.getAttendeeUser() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This email is already linked to an account. Sign in to manage its registration.");
        }
        if (registration.getAttendeeUser() != null
                && (attendee == null || !registration.getAttendeeUser().getId().equals(attendee.getId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registration not found.");
        }
        if (attendee != null && registration.getAttendeeUser() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Claim this guest registration through the verified email flow before reusing it.");
        }
    }

    private String withPaymentId(String url, PaymentAttempt attempt) {
        return url + (url.contains("?") ? "&" : "?")
                + "paymentId=" + attempt.getPublicId()
                + "&registrationId=" + attempt.getRegistration().getId();
    }

    private boolean hasOversizedFields(Map<String, String> fields) {
        return fields.values().stream().anyMatch(value -> value != null && value.length() > 512);
    }

    private boolean matchesAmount(String amountText, BigDecimal expected) {
        try {
            return new BigDecimal(amountText).compareTo(expected) == 0;
        } catch (NumberFormatException exception) {
            return false;
        }
    }

    private String safeField(String value, int maxLength) {
        if (value == null) return null;
        String cleaned = value.replaceAll("[\\p{Cntrl}&&[^\\r\\n\\t]]", "").trim();
        return cleaned.length() > maxLength ? cleaned.substring(0, maxLength) : cleaned;
    }

    private void requireGatewayConfiguration() {
        if (!configuration.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Online payments are not configured. Please contact the event organizer.");
        }
    }

    private ResponseStatusException invalidNotification() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment notification.");
    }
}
