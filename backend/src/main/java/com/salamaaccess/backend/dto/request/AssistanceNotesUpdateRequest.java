package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AssistanceNotesUpdateRequest(
        @NotBlank @Size(max = 2000) String notes
) {
}
