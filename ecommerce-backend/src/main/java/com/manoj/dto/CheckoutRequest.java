package com.manoj.dto;

import jakarta.validation.constraints.*;

public record CheckoutRequest(
        @NotBlank(message = "Shipping address is required")
        @Size(max = 500, message = "Address is too long") String shippingAddress
) {}