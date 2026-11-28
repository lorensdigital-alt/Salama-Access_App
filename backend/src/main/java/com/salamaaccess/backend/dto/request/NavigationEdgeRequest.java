package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.VerificationStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NavigationEdgeRequest(
        @NotNull Long fromNodeId,
        @NotNull Long toNodeId,
        @NotNull @DecimalMin("0.01") Double distanceMeters,
        @NotNull ConnectionType connectionType,
        Boolean bidirectional,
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
