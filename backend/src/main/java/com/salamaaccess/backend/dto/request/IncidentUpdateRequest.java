package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.UpdateType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record IncidentUpdateRequest(
        @NotNull UpdateType updateType,
        @NotBlank @Size(max = 4000) String message
) {
}
