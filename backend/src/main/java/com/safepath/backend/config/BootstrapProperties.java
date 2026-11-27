package com.safepath.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "safepath.bootstrap")
public record BootstrapProperties(
        String adminEmail,
        String adminPassword,
        String responderEmail,
        String responderPassword
) {
}
