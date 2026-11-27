package com.safepath.backend.dto.request;

import com.safepath.backend.enums.AssistanceStatus;
import jakarta.validation.constraints.NotNull;

public record AssistanceStatusUpdateRequest(
        @NotNull AssistanceStatus status
) {
}
