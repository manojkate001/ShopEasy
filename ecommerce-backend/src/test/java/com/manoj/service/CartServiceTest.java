package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.*;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.CartRepository;
import com.manoj.repository.ProductRepository;
import com.manoj.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    private static final String EMAIL = "a@test.com";

    @Mock CartRepository cartRepository;
    @Mock UserRepository userRepository;
    @Mock ProductRepository productRepository;
    @InjectMocks CartService cartService;

    private User user;
    private Product product;
    private Cart cart;

    @BeforeEach
    void setUp() {   // only builds objects; stubbing happens per test (strict stubs)
        user = User.builder().id(1L).email(EMAIL).build();
        product = Product.builder().id(10L).name("Mouse")
                .price(new BigDecimal("799.00")).stock(5).build();
        cart = Cart.builder().id(100L).user(user).build();
    }

    private void givenUserAndCart() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.of(cart));
    }

    private CartItem existingItem(long id, int qty) {
        CartItem item = CartItem.builder().id(id).cart(cart).product(product).quantity(qty).build();
        cart.getItems().add(item);
        return item;
    }

    @Test
    void getCart_noCartYet_createsEmptyCart() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdWithItems(1L)).thenReturn(Optional.empty());
        when(cartRepository.save(any(Cart.class))).thenReturn(cart);

        CartResponse res = cartService.getCart(EMAIL);

        assertThat(res.items()).isEmpty();
        assertThat(res.totalAmount()).isEqualByComparingTo("0");
    }

    @Test
    void addItem_newProduct_addsItemAndComputesTotals() {
        givenUserAndCart();
        when(productRepository.findById(10L)).thenReturn(Optional.of(product));

        CartResponse res = cartService.addItem(EMAIL, new AddToCartRequest(10L, 2));

        assertThat(res.items()).hasSize(1);
        assertThat(res.totalItems()).isEqualTo(2);
        assertThat(res.totalAmount()).isEqualByComparingTo("1598.00");
        verify(cartRepository).saveAndFlush(cart);
    }

    @Test
    void addItem_sameProductTwice_mergesIntoOneRow() {
        givenUserAndCart();
        existingItem(1L, 2);
        when(productRepository.findById(10L)).thenReturn(Optional.of(product));

        CartResponse res = cartService.addItem(EMAIL, new AddToCartRequest(10L, 1));

        assertThat(res.items()).hasSize(1);
        assertThat(res.items().get(0).quantity()).isEqualTo(3);
    }

    @Test
    void addItem_totalQuantityExceedsStock_throws() {
        givenUserAndCart();
        existingItem(1L, 3);                       // 3 already in cart + 3 more = 6 > stock 5
        when(productRepository.findById(10L)).thenReturn(Optional.of(product));

        assertThatThrownBy(() -> cartService.addItem(EMAIL, new AddToCartRequest(10L, 3)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Only 5");

        verify(cartRepository, never()).saveAndFlush(any());
    }

    @Test
    void addItem_unknownProduct_throwsNotFound() {
        givenUserAndCart();
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cartService.addItem(EMAIL, new AddToCartRequest(99L, 1)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateItem_quantityAboveStock_throws() {
        givenUserAndCart();
        existingItem(1L, 1);

        assertThatThrownBy(() -> cartService.updateItem(EMAIL, 1L, new UpdateCartItemRequest(6)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void removeItem_existing_removesIt() {
        givenUserAndCart();
        existingItem(1L, 2);

        CartResponse res = cartService.removeItem(EMAIL, 1L);

        assertThat(res.items()).isEmpty();
    }

    @Test
    void removeItem_unknownItem_throwsNotFound() {
        givenUserAndCart();

        assertThatThrownBy(() -> cartService.removeItem(EMAIL, 9999L))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}