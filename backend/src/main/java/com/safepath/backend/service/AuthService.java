package com.safepath.backend.service;

import com.safepath.backend.config.JwtProperties;
import com.safepath.backend.dto.request.LoginRequest;
import com.safepath.backend.dto.request.RegisterRequest;
import com.safepath.backend.dto.response.AuthResponse;
import com.safepath.backend.dto.response.UserResponse;
import com.safepath.backend.entity.User;
import com.safepath.backend.enums.Role;
import com.safepath.backend.exception.ConflictException;
import com.safepath.backend.repository.UserRepository;
import com.safepath.backend.security.JwtService;
import com.safepath.backend.security.SafePathUserDetails;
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

        SafePathUserDetails userDetails = new SafePathUserDetails(user);
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(token, "Bearer", jwtProperties.expirationMs(), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(SafePathUserDetails principal) {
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
