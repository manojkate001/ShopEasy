package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.*;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CartService {

    private final CartRepository cartRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;

    @Transactional
    public CartResponse getCart(String email) {
        return toResponse(getOrCreateCart(email));
    }

    @Transactional
    public CartResponse addItem(String email, AddToCartRequest request) {
        Cart cart = getOrCreateCart(email);
        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + request.productId()));

        CartItem existing = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(product.getId()))
                .findFirst().orElse(null);

        int newQty = request.quantity() + (existing == null ? 0 : existing.getQuantity());
        checkStock(product, newQty);

        if (existing != null) {
            existing.setQuantity(newQty);
        } else {
            cart.getItems().add(CartItem.builder().cart(cart).product(product).quantity(newQty).build());
        }
        cartRepository.saveAndFlush(cart);   // flush so new item gets its id before we map the response
        return toResponse(cart);
    }

    @Transactional
    public CartResponse updateItem(String email, Long itemId, UpdateCartItemRequest request) {
        Cart cart = getOrCreateCart(email);
        CartItem item = cart.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found: " + itemId));
        checkStock(item.getProduct(), request.quantity());
        item.setQuantity(request.quantity());
        return toResponse(cart);
    }

    @Transactional
    public CartResponse removeItem(String email, Long itemId) {
        Cart cart = getOrCreateCart(email);
        boolean removed = cart.getItems().removeIf(i -> i.getId().equals(itemId));   // orphanRemoval deletes the row
        if (!removed) {
            throw new ResourceNotFoundException("Cart item not found: " + itemId);
        }
        return toResponse(cart);
    }

    @Transactional
    public CartResponse clear(String email) {
        Cart cart = getOrCreateCart(email);
        cart.getItems().clear();
        return toResponse(cart);
    }

    // ---------- helpers ----------

    private Cart getOrCreateCart(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return cartRepository.findByUserIdWithItems(user.getId())
                .orElseGet(() -> cartRepository.save(Cart.builder().user(user).build()));
    }

    private void checkStock(Product product, int requestedQty) {
        if (product.getStock() < requestedQty) {
            throw new BadRequestException("Only " + product.getStock() + " unit(s) of '"
                    + product.getName() + "' available");
        }
    }

    private CartResponse toResponse(Cart cart) {
        List<CartItemResponse> items = cart.getItems().stream().map(i -> {
            Product p = i.getProduct();
            return new CartItemResponse(i.getId(), p.getId(), p.getName(), p.getImageUrl(), p.getPrice(),
                    i.getQuantity(), p.getPrice().multiply(BigDecimal.valueOf(i.getQuantity())));
        }).toList();
        BigDecimal total = items.stream().map(CartItemResponse::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        int count = items.stream().mapToInt(CartItemResponse::quantity).sum();
        return new CartResponse(cart.getId(), items, count, total);
    }
}