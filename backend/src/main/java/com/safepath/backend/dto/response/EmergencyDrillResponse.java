package com.safepath.backend.dto.response;

import com.safepath.backend.entity.EmergencyDrill;
import com.safepath.backend.enums.DrillStatus;
import com.safepath.backend.enums.IncidentType;

import java.time.Instant;

public record EmergencyDrillResponse(
        Long id,
        Long buildingId,
        Long organizedById,
        String title,
        String description,
        IncidentType scenarioType,
        DrillStatus status,
        Instant scheduledStart,
        Instant scheduledEnd,
        Instant completedAt,
        Integer participantTarget,
        String notes
) {
    public static EmergencyDrillResponse from(EmergencyDrill drill) {
        return new EmergencyDrillResponse(
                drill.getId(),
                Refs.id(drill.getBuilding()),
                Refs.id(drill.getOrganizedBy()),
                drill.getTitle(),
                drill.getDescription(),
                drill.getScenarioType(),
                drill.getStatus(),
                drill.getScheduledStart(),
                drill.getScheduledEnd(),
                drill.getCompletedAt(),
                drill.getParticipantTarget(),
                drill.getNotes()
        );
    }
}
