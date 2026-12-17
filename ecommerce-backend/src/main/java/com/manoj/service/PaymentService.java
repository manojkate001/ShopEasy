package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.Order;
import com.manoj.entity.OrderStatus;
import com.manoj.entity.Payment;
import com.manoj.entity.PaymentStatus;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.PaymentGatewayException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.OrderRepository;
import com.manoj.repository.PaymentRepository;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final RazorpayClient razorpayClient;
    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;

    @Value("${razorpay.key-id}")
    private String keyId;

    @Value("${razorpay.key-secret}")
    private String keySecret;

    @Transactional
    public PaymentInitResponse createPayment(String email, Long orderId) {
        Order order = orderRepository.findById(orderId)
                .filter(o -> o.getUser().getEmail().equals(email))
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));

        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Order is not awaiting payment");
        }

        Payment payment = order.getPayment();
        if (payment == null) {   // reuse the Razorpay order if the customer retries
            try {
                JSONObject req = new JSONObject();
                req.put("amount", order.getTotalAmount().movePointRight(2).longValueExact());
                req.put("currency", "INR");
                req.put("receipt", "order_" + order.getId());

                com.razorpay.Order rzpOrder = razorpayClient.orders.create(req);
                String rzpOrderId = rzpOrder.get("id");

                payment = paymentRepository.save(Payment.builder()
                        .order(order)
                        .razorpayOrderId(rzpOrderId)
                        .amount(order.getTotalAmount())
                        .status(PaymentStatus.CREATED)
                        .build());
            } catch (RazorpayException e) {
                log.error("Razorpay order creation failed", e);
                throw new PaymentGatewayException("Could not start payment. Please try again.");
            }
        }

        return new PaymentInitResponse(order.getId(), payment.getRazorpayOrderId(),
                payment.getAmount().movePointRight(2).longValueExact(), "INR", keyId);
    }

    @Transactional
    public PaymentResultResponse verify(String email, PaymentVerifyRequest request) {
        Payment payment = paymentRepository.findByRazorpayOrderId(request.razorpayOrderId())
                .filter(p -> p.getOrder().getUser().getEmail().equals(email))
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found"));
        Order order = payment.getOrder();

        if (payment.getStatus() == PaymentStatus.SUCCESS) {   // idempotent: safe to call twice
            return result(order, payment);
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Order is not awaiting payment");
        }

        boolean valid;
        try {
            JSONObject attrs = new JSONObject();
            attrs.put("razorpay_order_id", request.razorpayOrderId());
            attrs.put("razorpay_payment_id", request.razorpayPaymentId());
            attrs.put("razorpay_signature", request.razorpaySignature());
            valid = Utils.verifyPaymentSignature(attrs, keySecret);
        } catch (RazorpayException e) {
            valid = false;
        }
        if (!valid) {
            throw new BadRequestException("Payment verification failed");
        }

        payment.setRazorpayPaymentId(request.razorpayPaymentId());
        payment.setStatus(PaymentStatus.SUCCESS);
        order.setStatus(OrderStatus.PAID);
        return result(order, payment);
    }

    private PaymentResultResponse result(Order order, Payment payment) {
        return new PaymentResultResponse(order.getId(), order.getStatus(),
                payment.getStatus(), payment.getRazorpayPaymentId());
    }
}