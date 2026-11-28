package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.HazardType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record HazardRequest(
        Long incidentId,
        @NotNull Long floorId,
        Long nodeId,
        Long edgeId,
        @NotNull HazardType hazardType,
        @Size(max = 1000) String description
) {
}
