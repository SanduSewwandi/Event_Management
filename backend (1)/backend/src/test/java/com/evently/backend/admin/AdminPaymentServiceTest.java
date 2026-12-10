package com.evently.backend.admin;

import com.evently.backend.event.Event;
import com.evently.backend.event.EventCategory;
import com.evently.backend.event.EventRepository;
import com.evently.backend.event.EventStatus;
import com.evently.backend.event.EventType;
import com.evently.backend.payment.PaymentAttempt;
import com.evently.backend.payment.PaymentAttemptRepository;
import com.evently.backend.payment.PaymentStatus;
import com.evently.backend.registration.Registration;
import com.evently.backend.registration.RegistrationRepository;
import com.evently.backend.registration.RegistrationStatus;
import com.evently.backend.user.AdminController;
import com.evently.backend.user.User;
import com.evently.backend.user.UserRepository;
import com.evently.backend.user.UserRole;
import com.evently.backend.user.UserSession;
import com.evently.backend.user.UserSessionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class AdminPaymentServiceTest {

    @Autowired private AdminPaymentService adminPaymentService;
    @Autowired private AdminController adminController;
    @Autowired private UserRepository userRepository;
    @Autowired private UserSessionRepository userSessionRepository;
    @Autowired private EventRepository eventRepository;
    @Autowired private RegistrationRepository registrationRepository;
    @Autowired private PaymentAttemptRepository paymentRepository;

    @Test
    void filtersPaymentsByStatusDateAndSearchAndEnforcesAdminRole() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        User admin = userRepository.save(new User("Admin " + suffix, "admin-" + suffix + "@evently.test", "hash", UserRole.ADMIN));
        User attendee = userRepository.save(new User("Attendee " + suffix, "user-" + suffix + "@evently.test", "hash", UserRole.USER));

        UserSession adminSession = userSessionRepository.save(
                new UserSession("adm-" + UUID.randomUUID(), admin, LocalDateTime.now().plusHours(2)));
        UserSession userSession = userSessionRepository.save(
                new UserSession("usr-" + UUID.randomUUID(), attendee, LocalDateTime.now().plusHours(2)));

        Event event = new Event();
        event.setTitle("Colombo Tech Summit " + suffix);
        event.setDescription("Annual conference");
        event.setStartDateTime(LocalDateTime.now().plusDays(10));
        event.setLocation("Colombo");
        event.setEventType(EventType.PHYSICAL);
        event.setCategory(EventCategory.TECHNOLOGY);
        event.setCapacity(100);
        event.setTicketPrice(new BigDecimal("2500.00"));
        event.setTicketCurrency("LKR");
        event.setStatus(EventStatus.PUBLISHED);
        event.setOrganizer(admin);
        event = eventRepository.save(event);

        Registration reg = new Registration();
        reg.setEvent(event);
        reg.setAttendeeUser(attendee);
        reg.setAttendeeName(attendee.getFullName());
        reg.setAttendeeEmail(attendee.getEmail());
        reg.setTicketCount(2);
        reg.setStatus(RegistrationStatus.PENDING_PAYMENT);
        reg.setReservationExpiresAt(LocalDateTime.now().plusMinutes(15));
        reg = registrationRepository.save(reg);

        String orderId = "ORD-" + suffix;
        PaymentAttempt attempt = new PaymentAttempt(
                UUID.randomUUID().toString(),
                reg,
                orderId,
                new BigDecimal("5000.00"),
                "LKR"
        );
        attempt.setStatus(PaymentStatus.FAILED);
        attempt.setStatusMessage("Payment declined by issuer.");
        paymentRepository.save(attempt);

        Page<AdminPaymentDto> byOrder = adminPaymentService.searchPayments(
                orderId,
                PaymentStatus.FAILED,
                LocalDate.now().minusDays(1),
                LocalDate.now().plusDays(1),
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        assertEquals(1, byOrder.getTotalElements());
        AdminPaymentDto dto = byOrder.getContent().get(0);
        assertEquals(orderId, dto.merchantOrderId());
        assertEquals(new BigDecimal("5000.00"), dto.amount());
        assertEquals("LKR", dto.currency());
        assertEquals(PaymentStatus.FAILED, dto.status());
        assertEquals("Payment declined by issuer.", dto.statusMessage());

        MockHttpServletRequest adminReq = new MockHttpServletRequest();
        adminReq.addHeader("Authorization", "Bearer " + adminSession.getToken());
        Page<AdminPaymentDto> adminResult = adminController.getPayments(
                adminReq, "Colombo Tech Summit " + suffix, null, null, null, 0, 20);
        assertEquals(1, adminResult.getTotalElements());

        MockHttpServletRequest userReq = new MockHttpServletRequest();
        userReq.addHeader("Authorization", "Bearer " + userSession.getToken());
        ResponseStatusException forbidden = assertThrows(ResponseStatusException.class,
                () -> adminController.getPayments(userReq, null, null, null, null, 0, 20));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
    }
}
