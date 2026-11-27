package com.safepath.backend.dto.response;

/**
 * One alternative communication format derived from an approved instruction.
 */
public record AccessibleFormatResponse(
        String format,
        String label,
        String content
) {
}
