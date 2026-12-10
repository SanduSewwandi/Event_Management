package com.evently.backend.payment;

import com.evently.backend.payment.dto.PaymentInitiationRequest;
import com.evently.backend.payment.dto.PaymentInitiationResponse;
import com.evently.backend.payment.dto.PaymentStatusResponse;
import com.evently.backend.user.AuthHelper;
import com.evently.backend.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.util.MultiValueMap;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "http://localhost:4200")
public class PaymentController {

    private final PaymentService paymentService;
    private final AuthHelper authHelper;

    public PaymentController(PaymentService paymentService, AuthHelper authHelper) {
        this.paymentService = paymentService;
        this.authHelper = authHelper;
    }

    @PostMapping("/events/{eventId}/initiate")
    public PaymentInitiationResponse initiate(
            @PathVariable Long eventId,
            @Valid @RequestBody PaymentInitiationRequest request,
            HttpServletRequest servletRequest
    ) {
        User attendee = authHelper.getUserIfPresent(servletRequest).orElse(null);
        return paymentService.initiate(eventId, request, attendee);
    }

    @PostMapping(value = "/payhere/notify", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public String notifyPayHere(@RequestParam MultiValueMap<String, String> form) {
        paymentService.processNotification(form.toSingleValueMap());
        return "OK";
    }

    @GetMapping("/{paymentId}/status")
    public PaymentStatusResponse getStatus(
            @PathVariable String paymentId,
            HttpServletRequest request
    ) {
        return paymentService.getStatus(paymentId, authHelper.requireUser(request));
    }

    @GetMapping("/my-payments")
    public List<PaymentStatusResponse> getMyPayments(HttpServletRequest request) {
        return paymentService.getMyPayments(authHelper.requireUser(request));
    }
}
