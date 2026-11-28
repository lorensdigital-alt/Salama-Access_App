package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

public record BuildingOccupantRequest(
        Long floorId,
        @Size(max = 80) String unitLabel,
        @DecimalMin("0") @DecimalMax("800") Double mapX,
        @DecimalMin("0") @DecimalMax("590") Double mapY
) {
}
