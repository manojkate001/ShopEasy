package com.manoj.dto;

public record PaymentInitResponse(
        Long orderId,
        String razorpayOrderId,
        long amount,
        String currency,
        String keyId) {}