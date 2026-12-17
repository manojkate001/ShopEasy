package com.manoj.dto;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank(message = "Product name is required") String name,
        @Size(max = 2000) String description,
        @NotNull @DecimalMin(value = "0.01", message = "Price must be greater than 0") BigDecimal price,
        @NotNull @Min(value = 0, message = "Stock cannot be negative") Integer stock,
        String imageUrl,
        @NotNull(message = "Category id is required") Long categoryId
) {}
