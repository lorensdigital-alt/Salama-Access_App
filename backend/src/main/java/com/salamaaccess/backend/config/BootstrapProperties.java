package com.salamaaccess.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "salamaaccess.bootstrap")
public record BootstrapProperties(
        String adminEmail,
        String adminPassword,
        String responderEmail,
        String responderPassword
) {
}
