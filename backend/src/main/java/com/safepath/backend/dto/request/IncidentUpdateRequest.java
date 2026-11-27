package com.safepath.backend.dto.request;

import com.safepath.backend.enums.UpdateType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record IncidentUpdateRequest(
        @NotNull UpdateType updateType,
        @NotBlank @Size(max = 4000) String message
) {
}
