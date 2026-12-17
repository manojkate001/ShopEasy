package com.manoj.controller;

import com.manoj.dto.*;
import com.manoj.service.CartService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
@Tag(name = "Cart", description = "Customer shopping cart")
@SecurityRequirement(name = "bearerAuth")
public class CartController {

    private final CartService cartService;

    @Operation(summary = "Get current customer's cart")
    @GetMapping
    public CartResponse get(@AuthenticationPrincipal UserDetails user) {
        return cartService.getCart(user.getUsername());
    }

    @Operation(summary = "Add item to cart")
    @PostMapping("/items")
    public CartResponse add(@AuthenticationPrincipal UserDetails user,
                            @Valid @RequestBody AddToCartRequest request) {
        return cartService.addItem(user.getUsername(), request);
    }

    @Operation(summary = "Update item to cart")
    @PutMapping("/items/{itemId}")
    public CartResponse update(@AuthenticationPrincipal UserDetails user, @PathVariable Long itemId,
                               @Valid @RequestBody UpdateCartItemRequest request) {
        return cartService.updateItem(user.getUsername(), itemId, request);
    }

    @Operation(summary = "Delete item to cart")
    @DeleteMapping("/items/{itemId}")
    public CartResponse remove(@AuthenticationPrincipal UserDetails user, @PathVariable Long itemId) {
        return cartService.removeItem(user.getUsername(), itemId);
    }

    @Operation(summary = "Clear item to cart")
    @DeleteMapping
    public CartResponse clear(@AuthenticationPrincipal UserDetails user) {
        return cartService.clear(user.getUsername());
    }
}