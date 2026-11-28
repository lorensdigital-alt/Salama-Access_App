package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.SeverityLevel;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A clearly labelled simulated fire alarm. No real detection is implied. */
public record SimulatedFireRequest(
        @NotNull Long buildingId,
        Long floorId,
        @Size(max = 200) String title,
        @Size(max = 4000) String description,
        SeverityLevel severity
) {
}
