package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record FloorRequest(
        @NotNull @Min(-20) @Max(200) Integer floorNumber,
        @NotBlank @Size(max = 80) String label,
        @NotNull @PositiveOrZero Integer accessibleExitCount,
        @Size(max = 1000) String notes,
        @Size(max = 500) String floorPlanReference
) {
}
