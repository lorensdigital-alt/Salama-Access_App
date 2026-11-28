package com.salamaaccess.backend.dto.request;

import com.salamaaccess.backend.enums.SensorSource;
import com.salamaaccess.backend.enums.SeverityLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record SensorEventRequest(
        @NotNull SensorSource source,
        @NotBlank @Size(max = 100) String eventType,
        @NotNull Long buildingId,
        Long floorId,
        Long nodeId,
        SeverityLevel severity,
        Instant eventTime,
        @Size(max = 4000) String payloadJson,
        boolean createIncident,
        @Size(max = 200) String title,
        @Size(max = 4000) String description
) {
}
