package com.salamaaccess.backend.service;

import com.salamaaccess.backend.config.JwtProperties;
import com.salamaaccess.backend.dto.request.LoginRequest;
import com.salamaaccess.backend.dto.request.RegisterRequest;
import com.salamaaccess.backend.dto.response.AuthResponse;
import com.salamaaccess.backend.dto.response.UserResponse;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.exception.ConflictException;
import com.salamaaccess.backend.repository.UserRepository;
import com.salamaaccess.backend.security.JwtService;
import com.salamaaccess.backend.security.SalamaAccessUserDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private CurrentUserService currentUserService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtService,
                new JwtProperties("test-secret-key-must-be-at-least-32-bytes", 3_600_000),
                currentUserService
        );
    }

    @Test
    void registerCreatesIndividualWithHashedPassword() {
        when(userRepository.existsByEmailIgnoreCase("ada@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Password123!")).thenReturn("bcrypt-hash");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserResponse response = authService.register(
                new RegisterRequest(" Ada@Example.com ", "Password123!", "Ada", "Lovelace", "555-0100")
        );

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();

        assertThat(response.email()).isEqualTo("ada@example.com");
        assertThat(response.role()).isEqualTo(Role.INDIVIDUAL);
        assertThat(saved.getPasswordHash()).isEqualTo("bcrypt-hash");
        assertThat(saved.getPasswordHash()).isNotEqualTo("Password123!");
        assertThat(saved.isEnabled()).isTrue();
    }

    @Test
    void registerRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("ada@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("ada@example.com", "Password123!", "Ada", "Lovelace", null)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already exists");

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void loginRejectsWrongPassword() {
        User user = user(Role.INDIVIDUAL, "ada@example.com", "bcrypt-hash");
        when(userRepository.findByEmailIgnoreCase("ada@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("WrongPassword123!", "bcrypt-hash")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(new LoginRequest("ada@example.com", "WrongPassword123!")))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessageContaining("Invalid email or password");
    }

    @Test
    void loginReturnsJwtForValidCredentials() {
        User user = user(Role.RESPONDER, "responder@example.com", "bcrypt-hash");
        when(userRepository.findByEmailIgnoreCase("responder@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Password123!", "bcrypt-hash")).thenReturn(true);
        when(jwtService.generateToken(any(SalamaAccessUserDetails.class))).thenReturn("signed-jwt");

        AuthResponse response = authService.login(new LoginRequest("responder@example.com", "Password123!"));

        assertThat(response.token()).isEqualTo("signed-jwt");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.expiresInMs()).isEqualTo(3_600_000);
        assertThat(response.user().role()).isEqualTo(Role.RESPONDER);
    }

    private User user(Role role, String email, String passwordHash) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordHash);
        user.setFirstName("Test");
        user.setLastName("User");
        user.setRole(role);
        user.setEnabled(true);
        return user;
    }
}
