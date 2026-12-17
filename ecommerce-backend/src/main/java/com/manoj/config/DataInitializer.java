package com.manoj.config;
import com.manoj.entity.Role;
import com.manoj.entity.User;
import com.manoj.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedAdmin(UserRepository repo, PasswordEncoder encoder,
                                @Value("${app.admin.email}") String email,
                                @Value("${app.admin.password}") String password) {
        return args -> {
            if (!repo.existsByEmail(email)) {
                repo.save(User.builder()
                        .name("Admin")
                        .email(email)
                        .password(encoder.encode(password))
                        .role(Role.ADMIN)
                        .build());
            }
        };
    }
}