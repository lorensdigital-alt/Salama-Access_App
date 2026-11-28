package com.salamaaccess.backend.dto.response;

/**
 * Non-sensitive AI capability status. Deliberately contains no credentials.
 */
public record AiStatusResponse(
        boolean llmConfigured,
        String provider,
        String model,
        String notice
) {
}
