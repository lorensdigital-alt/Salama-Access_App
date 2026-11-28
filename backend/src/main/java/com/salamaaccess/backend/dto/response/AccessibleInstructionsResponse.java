package com.salamaaccess.backend.dto.response;

import java.time.Instant;
import java.util.List;

/**
 * Generated accessibility formats. Every field is derived from the persisted,
 * approved building instruction; clients cannot submit arbitrary source text.
 */
public record AccessibleInstructionsResponse(
        Long buildingId,
        String buildingName,
        String approvedSource,
        boolean approvedOnly,
        String generatedLabel,
        String simplified,
        List<String> steps,
        String audioReadyText,
        List<AccessibleFormatResponse> alternatives,
        String provider,
        boolean fallbackUsed,
        Instant generatedAt,
        String safetyNotice
) {
}
