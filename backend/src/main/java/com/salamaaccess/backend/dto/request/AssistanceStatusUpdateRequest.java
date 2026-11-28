package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.AssistanceStatus;
import jakarta.validation.constraints.NotNull;

public record AssistanceStatusUpdateRequest(
        @NotNull AssistanceStatus status
) {
}
