package com.manoj.controller;

import com.manoj.dto.*;
import com.manoj.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
@Tag(name = "Orders", description = "Customer checkout and order history")
@SecurityRequirement(name = "bearerAuth")
public class OrderController {

    private final OrderService orderService;

    @Operation(summary = "Checkout: create a PENDING order from the cart")
    @PostMapping("/checkout")
    public ResponseEntity<OrderResponse> checkout(@AuthenticationPrincipal UserDetails user,
                                                  @Valid @RequestBody CheckoutRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.checkout(user.getUsername(), request));
    }

    @Operation(summary = "MyOrders: look the myOrders")
    @GetMapping
    public List<OrderResponse> myOrders(@AuthenticationPrincipal UserDetails user) {
        return orderService.myOrders(user.getUsername());
    }

    @Operation(summary = "MyOrders: look the myOrders")
    @GetMapping("/{id}")
    public OrderResponse myOrder(@AuthenticationPrincipal UserDetails user, @PathVariable Long id) {
        return orderService.myOrder(user.getUsername(), id);
    }

    @Operation(summary = "Cancel: look the cancel myOrders")
    @PostMapping("/{id}/cancel")
    public OrderResponse cancel(@AuthenticationPrincipal UserDetails user, @PathVariable Long id) {
        return orderService.cancelMyOrder(user.getUsername(), id);
    }
}