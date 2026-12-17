package com.manoj.dto;
import com.manoj.entity.Role;

public record AuthResponse(
        String token,
        String tokenType,
        long expiresInMs,
        Long userId,
        String name,
        String email,
        Role role) {}
