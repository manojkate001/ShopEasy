package com.manoj.service;

import com.manoj.dto.CheckoutRequest;
import com.manoj.dto.OrderResponse;
import com.manoj.entity.*;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    private static final String EMAIL = "a@test.com";

    @Mock OrderRepository orderRepository;
    @Mock CartRepository cartRepository;
    @Mock UserRepository userRepository;
    @Mock ProductRepository productRepository;
    @InjectMocks OrderService orderService;

    private User user;
    private Product mouse;
    private Product keyboard;

    @BeforeEach
    void setUp() {
        user = User.builder().id(1L).email(EMAIL).build();
        mouse = Product.builder().id(10L).name("Mouse").price(new BigDecimal("799.00")).stock(5).build();
        keyboard = Product.builder().id(11L).name("Keyboard").price(new BigDecimal("250.50")).stock(5).build();
    }

    private Cart cartWith(CartItem... items) {
        Cart cart = Cart.builder().id(100L).user(user).build();
        for (CartItem i : items) cart.getItems().add(i);
        return cart;
    }

    private CartItem cartItem(Product p, int qty) {
        return CartItem.builder().product(p).quantity(qty).build();
    }

    private Order order(OrderStatus status, User owner) {
        return Order.builder().id(5L).user(owner).status(status)
                .totalAmount(new BigDecimal("1598.00")).shippingAddress("Pune").build();
    }

    // ---------- checkout ----------

    @Test
    void checkout_success_createsPendingOrderWithPriceSnapshotAndClearsCart() {
        Cart cart = cartWith(cartItem(mouse, 2), cartItem(keyboard, 1));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.of(cart));
        when(productRepository.decreaseStock(10L, 2)).thenReturn(1);
        when(productRepository.decreaseStock(11L, 1)).thenReturn(1);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = orderService.checkout(EMAIL, new CheckoutRequest("  Pune, MH 411001 "));

        assertThat(res.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(res.totalAmount()).isEqualByComparingTo("1848.50");   // 2*799.00 + 250.50
        assertThat(res.shippingAddress()).isEqualTo("Pune, MH 411001");
        assertThat(res.items()).hasSize(2);
        assertThat(res.items().get(0).priceAtPurchase()).isEqualByComparingTo("799.00");
        assertThat(cart.getItems()).isEmpty();
    }

    @Test
    void checkout_emptyCart_throwsAndTouchesNoStock() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.of(cartWith()));

        assertThatThrownBy(() -> orderService.checkout(EMAIL, new CheckoutRequest("Pune")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Cart is empty");

        verify(productRepository, never()).decreaseStock(anyLong(), anyInt());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void checkout_noCartAtAll_throws() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderService.checkout(EMAIL, new CheckoutRequest("Pune")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void checkout_secondItemOutOfStock_throwsAndOrderIsNeverSaved() {
        Cart cart = cartWith(cartItem(mouse, 2), cartItem(keyboard, 1));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.of(cart));
        when(productRepository.decreaseStock(10L, 2)).thenReturn(1);
        when(productRepository.decreaseStock(11L, 1)).thenReturn(0);   // not enough stock

        assertThatThrownBy(() -> orderService.checkout(EMAIL, new CheckoutRequest("Pune")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Keyboard");

        verify(orderRepository, never()).save(any());
        assertThat(cart.getItems()).hasSize(2);   // cart untouched
        // The first stock decrease is undone by the transaction rollback.
        // That needs a real DB, so we verified it manually in Step 7.
    }

    // ---------- customer cancel / ownership ----------

    @Test
    void cancelMyOrder_pending_restoresStockAndCancels() {
        Order order = order(OrderStatus.PENDING, user);
        order.getItems().add(OrderItem.builder().order(order).product(mouse).quantity(2)
                .priceAtPurchase(mouse.getPrice()).build());
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        OrderResponse res = orderService.cancelMyOrder(EMAIL, 5L);

        assertThat(res.status()).isEqualTo(OrderStatus.CANCELLED);
        verify(productRepository).increaseStock(10L, 2);
    }

    @Test
    void cancelMyOrder_alreadyPaid_throwsAndRestoresNothing() {
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order(OrderStatus.PAID, user)));

        assertThatThrownBy(() -> orderService.cancelMyOrder(EMAIL, 5L))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Only pending");

        verify(productRepository, never()).increaseStock(anyLong(), anyInt());
    }

    @Test
    void myOrder_belongsToSomeoneElse_looksLikeNotFound() {
        User other = User.builder().id(2L).email("b@test.com").build();
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order(OrderStatus.PENDING, other)));

        assertThatThrownBy(() -> orderService.myOrder(EMAIL, 5L))
                .isInstanceOf(ResourceNotFoundException.class);   // 404, not 403: don't reveal it exists
    }

    // ---------- admin state machine ----------

    @ParameterizedTest(name = "{0} -> {1} is allowed")
    @CsvSource({"PAID,SHIPPED", "SHIPPED,DELIVERED", "PAID,CANCELLED", "PENDING,CANCELLED"})
    void adminUpdateStatus_validTransitions(OrderStatus from, OrderStatus to) {
        Order order = order(from, user);
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        OrderResponse res = orderService.adminUpdateStatus(5L, to);

        assertThat(res.status()).isEqualTo(to);
    }

    @ParameterizedTest(name = "{0} -> {1} is rejected")
    @CsvSource({"PENDING,SHIPPED", "PENDING,PAID", "PAID,DELIVERED",
            "SHIPPED,CANCELLED", "DELIVERED,CANCELLED", "CANCELLED,SHIPPED"})
    void adminUpdateStatus_invalidTransitions(OrderStatus from, OrderStatus to) {
        Order order = order(from, user);
        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.adminUpdateStatus(5L, to))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Cannot change order");

        assertThat(order.getStatus()).isEqualTo(from);   // unchanged
    }
}