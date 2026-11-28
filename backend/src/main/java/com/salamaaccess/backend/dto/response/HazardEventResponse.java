package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.HazardEvent;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.SensorSource;

import java.time.Instant;

public record HazardEventResponse(
        Long id,
        Long incidentId,
        Long floorId,
        Long nodeId,
        Long edgeId,
        Long reportedById,
        HazardType hazardType,
        HazardStatus status,
        SensorSource source,
        boolean simulated,
        String simulationLabel,
        String description,
        Instant reportedAt,
        Instant clearedAt
) {
    public static HazardEventResponse from(HazardEvent hazard) {
        return new HazardEventResponse(
                hazard.getId(),
                Refs.id(hazard.getIncident()),
                Refs.id(hazard.getFloor()),
                Refs.id(hazard.getNode()),
                Refs.id(hazard.getEdge()),
                Refs.id(hazard.getReportedBy()),
                hazard.getHazardType(),
                hazard.getStatus(),
                hazard.getSource(),
                hazard.isSimulated(),
                hazard.isSimulated() ? "SIMULATED hazard - no real detection" : "Reported hazard",
                hazard.getDescription(),
                hazard.getReportedAt(),
                hazard.getClearedAt()
        );
    }
}
