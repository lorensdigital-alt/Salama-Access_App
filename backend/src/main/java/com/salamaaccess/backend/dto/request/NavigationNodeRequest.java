package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.NavigationNodeType;
import com.salamaaccess.backend.enums.VerificationStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NavigationNodeRequest(
        Long evacuationPointId,
        @NotBlank @Size(max = 150) String label,
        @NotNull NavigationNodeType nodeType,
        @NotNull @DecimalMin("0.0") @DecimalMax("1.0") Double relativeX,
        @NotNull @DecimalMin("0.0") @DecimalMax("1.0") Double relativeY,
        Boolean traversable,
        Boolean wheelchairAccessible,
        Boolean stepFree,
        Boolean requiresAssistance,
        Boolean ordinaryLift,
        VerificationStatus verificationStatus,
        ApprovalStatus approvalStatus,
        HazardStatus hazardStatus,
        @Size(max = 1000) String description
) {
}
