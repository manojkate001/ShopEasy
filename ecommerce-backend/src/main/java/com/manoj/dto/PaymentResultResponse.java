package com.manoj.dto;

import com.manoj.entity.OrderStatus;
import com.manoj.entity.PaymentStatus;

public record PaymentResultResponse(
        Long orderId,
        OrderStatus orderStatus,
        PaymentStatus paymentStatus,
        String razorpayPaymentId) {}