package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.Size;

public record GuidanceRecalculateRequest(
        @Size(max = 500) String reason
) {
}
