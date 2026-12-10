package com.evently.backend.payment;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.payment.dto.PaymentInitiationRequest;
import com.evently.backend.payment.dto.PaymentInitiationResponse;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationService;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.registration.dto.RegistrationRequest;
import com.evently.backend.ticket.EventTicketRepository;
import com.evently.backend.ticket.EventTicketStatus;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "evently.ticket.encryption-key=MDEyMzQ1Njc4OUFCQ0RFRjAxMjM0NTY3ODlBQkNERUY=",
        "evently.payhere.merchant-id=1212345",
        "evently.payhere.merchant-secret=sandbox-secret",
        "evently.payhere.mode=sandbox",
        "evently.payhere.notify-url=https://example.test/api/payments/payhere/notify",
        "evently.payhere.return-url=http://localhost:4200/payment/result",
        "evently.payhere.cancel-url=http://localhost:4200/payment/result"
})
class PaymentServiceIntegrationTest {

    @Autowired private UserRepository userRepository;
    @Autowired private EventRepository eventRepository;
    @Autowired private RegistrationRepository registrationRepository;
    @Autowired private PaymentAttemptRepository paymentRepository;
    @Autowired private EventTicketRepository ticketRepository;
    @Autowired private PaymentService paymentService;
    @Autowired private RegistrationService registrationService;
    @Autowired private TransactionTemplate transactionTemplate;

    private User organizer;
    private User attendee;
    private final List<Long> eventIds = new ArrayList<>();
    private final List<Long> userIds = new ArrayList<>();

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        organizer = saveUser("Payment organizer " + suffix, "payment-organizer-" + suffix + "@evently.test",
                UserRole.ORGANIZER);
        attendee = saveUser("Payment attendee " + suffix, "payment-attendee-" + suffix + "@evently.test",
                UserRole.USER);
    }

    @AfterEach
    void tearDown() {
        transactionTemplate.executeWithoutResult(status -> {
            for (Long eventId : eventIds) {
                for (Registration registration : registrationRepository.findByEventIdOrderByRegisteredAtDesc(eventId)) {
                    paymentRepository.deleteByRegistrationId(registration.getId());
                }
                ticketRepository.deleteByEvent_Id(eventId);
                registrationRepository.deleteByEventId(eventId);
                eventRepository.deleteById(eventId);
            }
            eventIds.clear();
            for (Long userId : userIds) {
                userRepository.deleteById(userId);
            }
            userIds.clear();
        });
    }

    @Test
    void reservesCapacityAndIssuesOneTicketPerSeatOnlyAfterVerifiedSuccess() {
        Event event = createPaidEvent(10);
        PaymentInitiationResponse checkout = startPayment(event, " 2 ");

        assertEquals("https://sandbox.payhere.lk/pay/checkout", checkout.checkoutUrl());
        assertEquals("3000.00", checkout.checkoutFields().get("amount"));
        assertEquals("LKR", checkout.checkoutFields().get("currency"));
        assertFalse(checkout.checkoutFields().containsKey("merchant_secret"));
        assertTrue(checkout.checkoutFields().get("hash").matches("[A-F0-9]{32}"));

        Registration registration = registrationRepository.findById(checkout.registrationId()).orElseThrow();
        assertEquals(RegistrationStatus.PENDING_PAYMENT, registration.getStatus());
        assertEquals(0, ticketRepository.countByRegistrationAndStatus(
                registration.getId(), com.evently.backend.ticket.EventTicketStatus.ACTIVE));

        paymentService.processNotification(notification(checkout, "20000001", "3000.00", "2"));

        Registration confirmed = registrationRepository.findById(checkout.registrationId()).orElseThrow();
        assertEquals(RegistrationStatus.CONFIRMED, confirmed.getStatus());
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(
                registration.getId(), com.evently.backend.ticket.EventTicketStatus.ACTIVE));
        assertEquals(PaymentStatus.SUCCESS, paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());

        paymentService.processNotification(notification(checkout, "20000001", "3000.00", "2"));
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(
                registration.getId(), com.evently.backend.ticket.EventTicketStatus.ACTIVE));
    }

    @Test
    void duplicateInitiationReusesReservationAndDoesNotDuplicateBookings() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse first = startPayment(event, "1");
        PaymentInitiationResponse retry = startPayment(event, "1");

        assertEquals(first.paymentId(), retry.paymentId());
        assertEquals(1, registrationRepository.findByEventIdOrderByRegisteredAtDesc(event.getId()).size());
        assertEquals(1, registrationRepository.sumActiveSeatsByEventId(event.getId(), LocalDateTime.now()));
    }

    @Test
    void rejectsForgedAndAmountMismatchedNotificationsWithoutConfirmingRegistration() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse checkout = startPayment(event, "1");
        Map<String, String> forged = notification(checkout, "20000002", "1500.00", "2");
        forged.put("md5sig", "00000000000000000000000000000000");
        assertThrows(ResponseStatusException.class, () -> paymentService.processNotification(forged));

        assertThrows(ResponseStatusException.class, () -> paymentService.processNotification(
                notification(checkout, "20000002", "1500.01", "2")));
        assertEquals(RegistrationStatus.PENDING_PAYMENT,
                registrationRepository.findById(checkout.registrationId()).orElseThrow().getStatus());
        assertEquals(PaymentStatus.PENDING,
                paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());
    }

    @Test
    void rejectsPaymentStatusReadsForAnotherUser() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse checkout = startPayment(event, "1");
        User other = saveUser("Other user", "other-" + UUID.randomUUID() + "@evently.test", UserRole.USER);

        ResponseStatusException failure = assertThrows(ResponseStatusException.class,
                () -> paymentService.getStatus(checkout.paymentId(), other));
        assertEquals(HttpStatus.NOT_FOUND, failure.getStatusCode());
    }

    @Test
    void lateSuccessForSupersededAttemptRequiresReviewInsteadOfConfirmingTwice() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse first = startPayment(event, "1");
        paymentService.processNotification(notification(first, "20000003", "1500.00", "-2"));
        PaymentInitiationResponse second = startPayment(event, "1");

        paymentService.processNotification(notification(first, "20000003", "1500.00", "2"));

        assertEquals(PaymentStatus.REVIEW_REQUIRED,
                paymentRepository.findByPublicId(first.paymentId()).orElseThrow().getStatus());
        assertEquals(RegistrationStatus.PENDING_PAYMENT,
                registrationRepository.findById(first.registrationId()).orElseThrow().getStatus());
        assertEquals(0, ticketRepository.countByRegistrationAndStatus(
                first.registrationId(), com.evently.backend.ticket.EventTicketStatus.ACTIVE));
        assertNotEquals(first.paymentId(), second.paymentId());
    }

    @Test
    void concurrentDuplicateSuccessCallbacksIssueTicketsOnlyOnce() throws Exception {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse checkout = startPayment(event, "2");
        Map<String, String> callback = notification(checkout, "20000004", "3000.00", "2");
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<?> first = executor.submit(() -> awaitAndProcess(start, callback));
            Future<?> second = executor.submit(() -> awaitAndProcess(start, callback));
            start.countDown();
            first.get(10, TimeUnit.SECONDS);
            second.get(10, TimeUnit.SECONDS);
        } finally {
            executor.shutdownNow();
        }
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(
                checkout.registrationId(), com.evently.backend.ticket.EventTicketStatus.ACTIVE));
    }

    @Test
    void rejectsLegacyUsdEventAndInvalidQuantityOrForeignRegistration() {
        Event legacyUsd = createPaidEvent(5);
        legacyUsd.setTicketCurrency("USD");
        eventRepository.save(legacyUsd);

        ResponseStatusException usdFailure = assertThrows(ResponseStatusException.class,
                () -> startPayment(legacyUsd, "1"));
        assertEquals(HttpStatus.CONFLICT, usdFailure.getStatusCode());

        Event lkrEvent = createPaidEvent(5);
        ResponseStatusException qtyFailure = assertThrows(ResponseStatusException.class,
                () -> startPayment(lkrEvent, "99"));
        assertEquals(HttpStatus.BAD_REQUEST, qtyFailure.getStatusCode());

        startPayment(lkrEvent, "1");
        User other = saveUser("Other", "other-init-" + UUID.randomUUID() + "@evently.test", UserRole.USER);
        ResponseStatusException foreignFailure = assertThrows(ResponseStatusException.class,
                () -> paymentService.initiate(lkrEvent.getId(), new PaymentInitiationRequest(
                        attendee.getFullName(),
                        attendee.getEmail(),
                        "+94771234567",
                        "1 Main Street",
                        "Colombo",
                        "Sri Lanka",
                        1
                ), other));
        assertEquals(HttpStatus.NOT_FOUND, foreignFailure.getStatusCode());
    }

    @Test
    void rejectsWrongMerchantIdOrderIdAndCurrencyInNotifications() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse checkout = startPayment(event, "1");

        Map<String, String> wrongMerchant = notification(checkout, "20000010", "1500.00", "2");
        wrongMerchant.put("merchant_id", "9999999");
        wrongMerchant.put("md5sig", PayHereHash.notificationHash(
                "9999999", wrongMerchant.get("order_id"), "1500.00", "LKR", "2", "sandbox-secret"));
        assertThrows(ResponseStatusException.class, () -> paymentService.processNotification(wrongMerchant));

        Map<String, String> wrongOrder = notification(checkout, "20000011", "1500.00", "2");
        wrongOrder.put("order_id", "unknown-order-" + UUID.randomUUID());
        wrongOrder.put("md5sig", PayHereHash.notificationHash(
                "1212345", wrongOrder.get("order_id"), "1500.00", "LKR", "2", "sandbox-secret"));
        assertThrows(ResponseStatusException.class, () -> paymentService.processNotification(wrongOrder));

        Map<String, String> wrongCurrency = notification(checkout, "20000012", "1500.00", "2");
        wrongCurrency.put("payhere_currency", "USD");
        wrongCurrency.put("md5sig", PayHereHash.notificationHash(
                "1212345", wrongCurrency.get("order_id"), "1500.00", "USD", "2", "sandbox-secret"));
        assertThrows(ResponseStatusException.class, () -> paymentService.processNotification(wrongCurrency));

        assertEquals(PaymentStatus.PENDING,
                paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());
    }

    @Test
    void handlesPendingCancelledFailedAndChargebackNotificationsAndPreventsDowngrade() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse checkout = startPayment(event, "2");

        paymentService.processNotification(notification(checkout, "20000020", "3000.00", "0"));
        assertEquals(PaymentStatus.PENDING,
                paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());

        paymentService.processNotification(notification(checkout, "20000020", "3000.00", "-1"));
        assertEquals(PaymentStatus.CANCELLED,
                paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());

        PaymentInitiationResponse retry = startPayment(event, "2");
        paymentService.processNotification(notification(retry, "20000021", "3000.00", "-2"));
        assertEquals(PaymentStatus.FAILED,
                paymentRepository.findByPublicId(retry.paymentId()).orElseThrow().getStatus());

        PaymentInitiationResponse successAttempt = startPayment(event, "2");
        paymentService.processNotification(notification(successAttempt, "20000022", "3000.00", "2"));
        assertEquals(PaymentStatus.SUCCESS,
                paymentRepository.findByPublicId(successAttempt.paymentId()).orElseThrow().getStatus());
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(
                successAttempt.registrationId(), EventTicketStatus.ACTIVE));

        // Conflicting failed callback after success must not downgrade SUCCESS
        paymentService.processNotification(notification(successAttempt, "20000022", "3000.00", "-2"));
        assertEquals(PaymentStatus.SUCCESS,
                paymentRepository.findByPublicId(successAttempt.paymentId()).orElseThrow().getStatus());
        assertEquals(RegistrationStatus.CONFIRMED,
                registrationRepository.findById(successAttempt.registrationId()).orElseThrow().getStatus());

        // Verified chargeback cancels registration and voids tickets
        paymentService.processNotification(notification(successAttempt, "20000022", "3000.00", "-3"));
        assertEquals(PaymentStatus.CHARGEDBACK,
                paymentRepository.findByPublicId(successAttempt.paymentId()).orElseThrow().getStatus());
        assertEquals(RegistrationStatus.CANCELLED,
                registrationRepository.findById(successAttempt.registrationId()).orElseThrow().getStatus());
        assertEquals(0, ticketRepository.countByRegistrationAndStatus(
                successAttempt.registrationId(), EventTicketStatus.ACTIVE));
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(
                successAttempt.registrationId(), EventTicketStatus.VOID));
    }

    @Test
    void enforcesPayHerePaymentIdUniquenessAcrossOrders() {
        Event event = createPaidEvent(5);
        PaymentInitiationResponse first = startPayment(event, "1");
        paymentService.processNotification(notification(first, "20000030", "1500.00", "2"));

        User secondUser = saveUser("Second", "second-" + UUID.randomUUID() + "@evently.test", UserRole.USER);
        PaymentInitiationResponse second = paymentService.initiate(event.getId(), new PaymentInitiationRequest(
                secondUser.getFullName(),
                secondUser.getEmail(),
                "+94771234568",
                "2 Main Street",
                "Colombo",
                "Sri Lanka",
                1
        ), secondUser);

        assertThrows(ResponseStatusException.class,
                () -> paymentService.processNotification(notification(second, "20000030", "1500.00", "2")));
    }

    @Test
    void expireReservationsReleasesUnpaidCapacityAndFreeRegistrationStillWorks() {
        Event paidEvent = createPaidEvent(2);
        PaymentInitiationResponse checkout = startPayment(paidEvent, "2");
        assertEquals(2, registrationRepository.sumActiveSeatsByEventId(paidEvent.getId(), LocalDateTime.now()));

        Registration reg = registrationRepository.findById(checkout.registrationId()).orElseThrow();
        reg.setReservationExpiresAt(LocalDateTime.now().minusMinutes(1));
        registrationRepository.save(reg);

        int expiredCount = paymentService.expireReservations();
        assertTrue(expiredCount >= 1);
        assertEquals(RegistrationStatus.EXPIRED,
                registrationRepository.findById(checkout.registrationId()).orElseThrow().getStatus());
        assertEquals(PaymentStatus.EXPIRED,
                paymentRepository.findByPublicId(checkout.paymentId()).orElseThrow().getStatus());
        assertEquals(0, registrationRepository.sumActiveSeatsByEventId(paidEvent.getId(), LocalDateTime.now()));

        // Free event registration still works directly without PayHere
        LocalDateTime start = LocalDateTime.now().plusDays(5);
        Event freeEvent = new Event();
        freeEvent.setTitle("Free community event");
        freeEvent.setDescription("Free entry");
        freeEvent.setStartDateTime(start);
        freeEvent.setEndDateTime(start.plusHours(2));
        freeEvent.setLocation("Kandy");
        freeEvent.setEventType(EventType.PHYSICAL);
        freeEvent.setCategory(EventCategory.COMMUNITY);
        freeEvent.setCapacity(10);
        freeEvent.setTicketPrice(BigDecimal.ZERO);
        freeEvent.setTicketCurrency("LKR");
        freeEvent.setStatus(EventStatus.PUBLISHED);
        freeEvent.setOrganizer(organizer);
        Event savedFree = eventRepository.save(freeEvent);
        eventIds.add(savedFree.getId());

        var freeReg = registrationService.register(savedFree.getId(), new RegistrationRequest(
                attendee.getFullName(), attendee.getEmail(), 2
        ), attendee);
        assertEquals(RegistrationStatus.CONFIRMED, freeReg.status());
        assertEquals(2, ticketRepository.countByRegistrationAndStatus(freeReg.id(), EventTicketStatus.ACTIVE));
    }

    private void awaitAndProcess(CountDownLatch start, Map<String, String> callback) {
        try {
            assertTrue(start.await(5, TimeUnit.SECONDS));
            paymentService.processNotification(callback);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }

    private PaymentInitiationResponse startPayment(Event event, String quantity) {
        return paymentService.initiate(event.getId(), new PaymentInitiationRequest(
                attendee.getFullName(),
                attendee.getEmail(),
                "+94771234567",
                "1 Main Street",
                "Colombo",
                "Sri Lanka",
                Integer.valueOf(quantity.trim())
        ), attendee);
    }

    private Map<String, String> notification(
            PaymentInitiationResponse checkout,
            String paymentId,
            String amount,
            String status
    ) {
        Map<String, String> fields = new HashMap<>();
        fields.put("merchant_id", "1212345");
        fields.put("order_id", checkout.checkoutFields().get("order_id"));
        fields.put("payment_id", paymentId);
        fields.put("payhere_amount", amount);
        fields.put("payhere_currency", "LKR");
        fields.put("status_code", status);
        fields.put("md5sig", PayHereHash.notificationHash(
                "1212345", fields.get("order_id"), amount, "LKR", status, "sandbox-secret"));
        fields.put("method", "VISA");
        fields.put("status_message", "Sandbox test");
        return fields;
    }

    private Event createPaidEvent(int capacity) {
        LocalDateTime start = LocalDateTime.now().plusDays(7);
        Event event = new Event();
        event.setTitle("Paid sandbox event");
        event.setDescription("Payment integration test");
        event.setStartDateTime(start);
        event.setEndDateTime(start.plusHours(2));
        event.setLocation("Colombo");
        event.setEventType(EventType.PHYSICAL);
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(capacity);
        event.setTicketPrice(new BigDecimal("1500.00"));
        event.setTicketCurrency("LKR");
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(organizer);
        Event saved = eventRepository.save(event);
        eventIds.add(saved.getId());
        return saved;
    }

    private User saveUser(String name, String email, String role) {
        User saved = userRepository.save(new User(name, email, "test-password-hash", role));
        userIds.add(saved.getId());
        return saved;
    }
}
