package com.salamaaccess.backend.config;

import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.enums.Role;
import com.salamaaccess.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Optionally provisions the first administrator and responder from environment variables.
 * Both email and password must be provided for a role; otherwise the initializer does nothing.
 */
@Component
public class BootstrapUserInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapUserInitializer.class);

    private final BootstrapProperties properties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public BootstrapUserInitializer(BootstrapProperties properties,
                                    UserRepository userRepository,
                                    PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        createIfConfigured(properties.adminEmail(), properties.adminPassword(), Role.ADMIN, "administrator");
        createIfConfigured(properties.responderEmail(), properties.responderPassword(), Role.RESPONDER, "responder");
    }

    private void createIfConfigured(String email, String password, Role role, String label) {
        boolean emailSet = hasText(email);
        boolean passwordSet = hasText(password);
        if (!emailSet && !passwordSet) {
            return;
        }
        if (!emailSet || !passwordSet) {
            throw new IllegalStateException("Bootstrap " + label + " requires both email and password");
        }
        if (password.length() < 8) {
            throw new IllegalStateException("Bootstrap " + label + " password must be at least 8 characters");
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            log.info("Bootstrap {} already exists; skipping", label);
            return;
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setFirstName("SalamaAccess");
        user.setLastName(label.substring(0, 1).toUpperCase(Locale.ROOT) + label.substring(1));
        user.setRole(role);
        user.setEnabled(true);
        userRepository.save(user);
        log.info("Bootstrap {} account created for {}", label, normalizedEmail);
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
