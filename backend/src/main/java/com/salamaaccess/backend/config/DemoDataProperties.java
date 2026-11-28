package com.salamaaccess.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration for the clearly labelled TechSavanna demonstration scenario.
 * The seed runs only when enabled and outside the test/prod profiles.
 */
@ConfigurationProperties(prefix = "salamaaccess.demo")
public record DemoDataProperties(
        boolean enabled,
        String password,
        String adminEmail,
        String responderEmail,
        String firstOccupantEmail,
        String secondOccupantEmail,
        String thirdOccupantEmail
) {
}
