package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.SeverityLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record EmergencyActivationRequest(
        @NotNull Long buildingId,
        Long floorId,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        @NotNull IncidentType incidentType,
        @NotNull SeverityLevel severity
) {
}
