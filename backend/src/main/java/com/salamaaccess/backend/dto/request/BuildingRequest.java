package com.salamaaccess.backend.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record BuildingRequest(
        @NotBlank @Size(max = 200) String name,
        @NotBlank @Size(max = 255) String addressLine,
        @NotBlank @Size(max = 120) String city,
        @Size(max = 120) String region,
        @Size(max = 20) String postalCode,
        @Size(max = 80) String country,
        @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
        @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
        @Size(max = 2000) String description,
        @Size(max = 4000) String evacuationInformation
) {
}
