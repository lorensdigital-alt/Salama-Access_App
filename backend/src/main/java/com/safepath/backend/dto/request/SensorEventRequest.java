package com.safepath.backend.dto.request;

import com.safepath.backend.enums.SensorSource;
import com.safepath.backend.enums.SeverityLevel;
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
