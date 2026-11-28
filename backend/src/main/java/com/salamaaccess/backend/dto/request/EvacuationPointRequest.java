package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.EvacuationPointType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record EvacuationPointRequest(
        Long floorId,
        @NotBlank @Size(max = 150) String name,
        @NotNull EvacuationPointType pointType,
        @Size(max = 2000) String description,
        @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
        @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
        boolean wheelchairAccessible,
        @PositiveOrZero Integer capacity,
        @Size(max = 2000) String instructions
) {
}
