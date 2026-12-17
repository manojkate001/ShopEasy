package com.manoj.controller;

import com.manoj.dto.*;
import com.manoj.entity.OrderStatus;
import com.manoj.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/orders")
@RequiredArgsConstructor
@Tag(name = "Admin - Orders", description = "Order management (ADMIN only)")
@SecurityRequirement(name = "bearerAuth")
public class AdminOrderController {

    private final OrderService orderService;

    @Operation(summary = "List the AdminOrders")
    @GetMapping
    public PageResponse<OrderResponse> list(@RequestParam(required = false) OrderStatus status,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return orderService.adminList(status, page, size);
    }
    @Operation(summary = "get the AdminOrders")
    @GetMapping("/{id}")
    public OrderResponse get(@PathVariable Long id) {
        return orderService.adminGet(id);
    }

    @Operation(summary = "update the status of AdminOrders")
    @PatchMapping("/{id}/status")
    public OrderResponse updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest request) {
        return orderService.adminUpdateStatus(id, request.status());
    }
}