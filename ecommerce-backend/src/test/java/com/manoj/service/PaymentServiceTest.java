package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.*;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.OrderRepository;
import com.manoj.repository.PaymentRepository;
import com.razorpay.RazorpayClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    private static final String EMAIL = "a@test.com";
    private static final String SECRET = "test_secret_123";
    private static final String RZP_ORDER = "order_abc";
    private static final String RZP_PAYMENT = "pay_test123";

    @Mock RazorpayClient razorpayClient;
    @Mock PaymentRepository paymentRepository;
    @Mock OrderRepository orderRepository;
    @InjectMocks PaymentService paymentService;

    private User user;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(paymentService, "keyId", "rzp_test_key");
        ReflectionTestUtils.setField(paymentService, "keySecret", SECRET);
        user = User.builder().id(1L).email(EMAIL).build();
    }

    private Order order(OrderStatus status) {
        return Order.builder().id(5L).user(user).status(status)
                .totalAmount(new BigDecimal("1598.00")).build();
    }

    private Payment payment(Order order, PaymentStatus status) {
        return Payment.builder().id(1L).order(order).razorpayOrderId(RZP_ORDER)
                .amount(order.getTotalAmount()).status(status).build();
    }

    private VerifyHelper verifyReq(String signature) {
        return new VerifyHelper(new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, signature));
    }

    private record VerifyHelper(PaymentVerifyRequest request) {}

    /** Same formula Razorpay uses: HMAC_SHA256(orderId + "|" + paymentId, secret) as hex. */
    private String sign(String orderId, String paymentId) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] hash = mac.doFinal((orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : hash) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    // ---------- verify ----------

    @Test
    void verify_validSignature_marksOrderPaidAndPaymentSuccess() throws Exception {
        Order order = order(OrderStatus.PENDING);
        Payment payment = payment(order, PaymentStatus.CREATED);
        when(paymentRepository.findByRazorpayOrderId(RZP_ORDER)).thenReturn(Optional.of(payment));

        PaymentResultResponse res = paymentService.verify(EMAIL,
                new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, sign(RZP_ORDER, RZP_PAYMENT)));

        assertThat(res.orderStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(res.paymentStatus()).isEqualTo(PaymentStatus.SUCCESS);
        assertThat(payment.getRazorpayPaymentId()).isEqualTo(RZP_PAYMENT);
    }

    @Test
    void verify_tamperedSignature_throwsAndOrderStaysPending() {
        Order order = order(OrderStatus.PENDING);
        Payment payment = payment(order, PaymentStatus.CREATED);
        when(paymentRepository.findByRazorpayOrderId(RZP_ORDER)).thenReturn(Optional.of(payment));

        assertThatThrownBy(() -> paymentService.verify(EMAIL,
                new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, "deadbeef")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Payment verification failed");

        assertThat(order.getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.CREATED);
    }

    @Test
    void verify_alreadySuccessful_isIdempotent() {
        Order order = order(OrderStatus.PAID);
        Payment payment = payment(order, PaymentStatus.SUCCESS);
        when(paymentRepository.findByRazorpayOrderId(RZP_ORDER)).thenReturn(Optional.of(payment));

        PaymentResultResponse res = paymentService.verify(EMAIL,
                new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, "any-signature-is-fine-now"));

        assertThat(res.orderStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(res.paymentStatus()).isEqualTo(PaymentStatus.SUCCESS);
    }

    @Test
    void verify_paymentBelongsToAnotherUser_looksLikeNotFound() throws Exception {
        User other = User.builder().id(2L).email("b@test.com").build();
        Order order = Order.builder().id(5L).user(other).status(OrderStatus.PENDING)
                .totalAmount(new BigDecimal("1598.00")).build();
        when(paymentRepository.findByRazorpayOrderId(RZP_ORDER))
                .thenReturn(Optional.of(payment(order, PaymentStatus.CREATED)));

        assertThatThrownBy(() -> paymentService.verify(EMAIL,
                new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, sign(RZP_ORDER, RZP_PAYMENT))))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void verify_orderNoLongerPending_throws() throws Exception {
        Order order = order(OrderStatus.CANCELLED);
        when(paymentRepository.findByRazorpayOrderId(RZP_ORDER))
                .thenReturn(Optional.of(payment(order, PaymentStatus.CREATED)));

        assertThatThrownBy(() -> paymentService.verify(EMAIL,
                new PaymentVerifyRequest(RZP_ORDER, RZP_PAYMENT, sign(RZP_ORDER, RZP_PAYMENT))))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("not awaiting payment");
    }

    // ---------- create ----------

    @Test
    void createPayment_orderNotPending_throws() {
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order(OrderStatus.PAID)));

        assertThatThrownBy(() -> paymentService.createPayment(EMAIL, 5L))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createPayment_someoneElsesOrder_looksLikeNotFound() {
        User other = User.builder().id(2L).email("b@test.com").build();
        Order order = Order.builder().id(5L).user(other).status(OrderStatus.PENDING)
                .totalAmount(new BigDecimal("1598.00")).build();
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> paymentService.createPayment(EMAIL, 5L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void createPayment_retry_reusesExistingRazorpayOrder() {
        Order order = order(OrderStatus.PENDING);
        order.setPayment(payment(order, PaymentStatus.CREATED));
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        PaymentInitResponse res = paymentService.createPayment(EMAIL, 5L);

        assertThat(res.razorpayOrderId()).isEqualTo(RZP_ORDER);
        assertThat(res.amount()).isEqualTo(159800L);          // paise
        assertThat(res.keyId()).isEqualTo("rzp_test_key");
        verifyNoInteractions(razorpayClient);                 // no second Razorpay order
    }
}