package com.safepath.backend.dto.response;

import com.safepath.backend.entity.SensorEvent;
import com.safepath.backend.enums.SensorEventStatus;
import com.safepath.backend.enums.SensorSource;
import com.safepath.backend.enums.SeverityLevel;

import java.time.Instant;

public record SensorEventResponse(
        Long id,
        Long buildingId,
        Long floorId,
        Long incidentId,
        Long receivedById,
        Long nodeId,
        SensorSource source,
        String eventType,
        SensorEventStatus status,
        SeverityLevel severity,
        String validationNotes,
        String payloadJson,
        boolean simulated,
        String simulationLabel,
        Instant eventTime,
        Instant receivedAt
) {
    public static SensorEventResponse from(SensorEvent event) {
        return new SensorEventResponse(
                event.getId(),
                Refs.id(event.getBuilding()),
                Refs.id(event.getFloor()),
                Refs.id(event.getIncident()),
                Refs.id(event.getReceivedBy()),
                Refs.id(event.getNode()),
                event.getSource(),
                event.getEventType(),
                event.getStatus(),
                event.getSeverity(),
                event.getValidationNotes(),
                event.getPayloadJson(),
                event.isSimulated(),
                event.isSimulated() ? "SIMULATED - no real hardware detection" : "HUMAN REPORT - not a sensor detection",
                event.getEventTime(),
                event.getReceivedAt()
        );
    }
}
