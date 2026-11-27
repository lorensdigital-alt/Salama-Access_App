package com.safepath.backend.dto.response;

import com.safepath.backend.entity.EmergencyIncident;
import com.safepath.backend.enums.IncidentStatus;
import com.safepath.backend.enums.IncidentType;
import com.safepath.backend.enums.SeverityLevel;

import java.time.Instant;

public record EmergencyIncidentResponse(
        Long id,
        Long buildingId,
        Long floorId,
        Long reportedById,
        String title,
        String description,
        IncidentType incidentType,
        SeverityLevel severity,
        IncidentStatus status,
        Instant startedAt,
        Instant resolvedAt,
        Instant cancelledAt,
        long version,
        Instant updatedAt
) {
    public static EmergencyIncidentResponse from(EmergencyIncident incident) {
        return new EmergencyIncidentResponse(
                incident.getId(),
                Refs.id(incident.getBuilding()),
                Refs.id(incident.getFloor()),
                Refs.id(incident.getReportedBy()),
                incident.getTitle(),
                incident.getDescription(),
                incident.getIncidentType(),
                incident.getSeverity(),
                incident.getStatus(),
                incident.getStartedAt(),
                incident.getResolvedAt(),
                incident.getCancelledAt(),
                incident.getVersion(),
                incident.getUpdatedAt()
        );
    }
}
