package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record FloorPlanVerificationRequest(
        @NotBlank @Size(max = 2000) String verificationNotes,
        boolean checklistConfirmed
) {
}
