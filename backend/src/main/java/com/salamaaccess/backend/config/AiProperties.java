package com.salamaaccess.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Server-side configuration for the optional LLM provider. The API key is
 * supplied through the environment and is never serialized to clients.
 */
@ConfigurationProperties(prefix = "salamaaccess.ai")
public record AiProperties(
        boolean enabled,
        String apiKey,
        String baseUrl,
        String model,
        int timeoutMs,
        int maxOutputTokens
) {
    public boolean hasCredentials() {
        return enabled && apiKey != null && !apiKey.isBlank();
    }
}
