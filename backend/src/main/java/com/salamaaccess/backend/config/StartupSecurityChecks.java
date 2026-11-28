package com.salamaaccess.backend.config;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

@Component
public class StartupSecurityChecks {

    public StartupSecurityChecks(JwtProperties jwtProperties, Environment environment) {
        byte[] secretBytes = jwtProperties.secret().getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes");
        }
        boolean production = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (production && jwtProperties.secret().startsWith("dev-only")) {
            throw new IllegalStateException("Refusing to start the prod profile with the development JWT secret. Set JWT_SECRET.");
        }
    }
}
