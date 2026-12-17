package com.manoj.dto;

import jakarta.validation.constraints.*;

public record UpdateCartItemRequest(
        @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity
) {}