package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.Role;
import com.manoj.entity.User;
import com.manoj.exception.DuplicateResourceException;
import com.manoj.repository.UserRepository;
import com.manoj.security.JwtService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock AuthenticationManager authenticationManager;
    @Mock JwtService jwtService;
    @InjectMocks AuthService authService;

    @Test
    void register_success_createsCustomerWithHashedPasswordAndNormalizedEmail() {
        when(userRepository.existsByEmail("manoj@test.com")).thenReturn(false);
        when(passwordEncoder.encode("Pass@1234")).thenReturn("HASHED");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-token");
        when(jwtService.getExpirationMs()).thenReturn(3600000L);

        AuthResponse res = authService.register(
                new RegisterRequest(" Manoj ", "  Manoj@Test.com ", "Pass@1234"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();
        assertThat(saved.getEmail()).isEqualTo("manoj@test.com");
        assertThat(saved.getName()).isEqualTo("Manoj");
        assertThat(saved.getPassword()).isEqualTo("HASHED");   // never the raw password
        assertThat(saved.getRole()).isEqualTo(Role.CUSTOMER);  // clients can't pick a role
        assertThat(res.token()).isEqualTo("jwt-token");
    }

    @Test
    void register_duplicateEmail_throwsAndSavesNothing() {
        when(userRepository.existsByEmail("manoj@test.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Manoj", "manoj@test.com", "Pass@1234")))
                .isInstanceOf(DuplicateResourceException.class);

        verify(userRepository, never()).save(any());
    }

    @Test
    void login_success_returnsToken() {
        User user = User.builder().id(1L).name("Manoj").email("manoj@test.com").role(Role.CUSTOMER).build();
        when(userRepository.findByEmail("manoj@test.com")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("jwt-token");
        when(jwtService.getExpirationMs()).thenReturn(3600000L);

        AuthResponse res = authService.login(new LoginRequest("Manoj@Test.com", "Pass@1234"));

        assertThat(res.token()).isEqualTo("jwt-token");
        assertThat(res.role()).isEqualTo(Role.CUSTOMER);
        verify(authenticationManager).authenticate(any());
    }

    @Test
    void login_wrongPassword_propagatesAndIssuesNoToken() {
        when(authenticationManager.authenticate(any())).thenThrow(new BadCredentialsException("bad"));

        assertThatThrownBy(() -> authService.login(new LoginRequest("manoj@test.com", "wrong")))
                .isInstanceOf(BadCredentialsException.class);

        verify(jwtService, never()).generateToken(any());
    }
}