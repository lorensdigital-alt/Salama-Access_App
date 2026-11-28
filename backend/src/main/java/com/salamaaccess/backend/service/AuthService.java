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
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final CurrentUserService currentUserService;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       JwtProperties jwtProperties,
                       CurrentUserService currentUserService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists");
        }

        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(trimToNull(request.phone()));
        user.setRole(Role.INDIVIDUAL);
        user.setEnabled(true);

        return UserResponse.from(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(normalizeEmail(request.email()))
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!user.isEnabled() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        SalamaAccessUserDetails userDetails = new SalamaAccessUserDetails(user);
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(token, "Bearer", jwtProperties.expirationMs(), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(SalamaAccessUserDetails principal) {
        return UserResponse.from(currentUserService.require(principal));
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
