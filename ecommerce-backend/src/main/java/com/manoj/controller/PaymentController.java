package com.manoj.controller;

import com.manoj.dto.*;
import com.manoj.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
@Tag(name = "Payments", description = "Razorpay payment flow")
@SecurityRequirement(name = "bearerAuth")
public class PaymentController {

    private final PaymentService paymentService;

    @Operation(summary = "Create a Razorpay order for a PENDING order")
    @PostMapping("/create/{orderId}")
    public PaymentInitResponse create(@AuthenticationPrincipal UserDetails user, @PathVariable Long orderId) {
        return paymentService.createPayment(user.getUsername(), orderId);
    }

    @Operation(summary = "Verify Razorpay signature and mark order PAID")
    @PostMapping("/verify")
    public PaymentResultResponse verify(@AuthenticationPrincipal UserDetails user,
                                        @Valid @RequestBody PaymentVerifyRequest request) {
        return paymentService.verify(user.getUsername(), request);
    }
}