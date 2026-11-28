package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.enums.IncidentStatus;
import com.salamaaccess.backend.enums.IncidentType;
import com.salamaaccess.backend.enums.SeverityLevel;

import java.time.Instant;
import java.util.List;

/**
 * Authoritative incident snapshot for responders and administrators.
 * Counts are calculated from persisted occupancy and assistance records.
 */
public record EmergencyIncidentSummaryResponse(
        Long incidentId,
        String title,
        IncidentStatus status,
        IncidentType incidentType,
        SeverityLevel severity,
        Long buildingId,
        String buildingName,
        Long floorId,
        String floorLabel,
        Instant startedAt,
        Instant endedAt,
        long durationSeconds,
        int registeredOccupants,
        int occupantsRequiringAssistance,
        int requestsGenerated,
        int requestsAcknowledged,
        int requestsCompleted,
        int requestsOutstanding,
        int requestsCancelled,
        List<AffectedOccupantResponse> occupants,
        List<AssistanceRequestResponse> requests
) {
    public EmergencyIncidentSummaryResponse {
        occupants = occupants == null ? List.of() : List.copyOf(occupants);
        requests = requests == null ? List.of() : List.copyOf(requests);
    }

    public static EmergencyIncidentSummaryResponse from(EmergencyIncident incident,
                                                       List<AffectedOccupantResponse> occupants,
                                                       List<AssistanceRequestResponse> requests) {
        Instant endedAt = incident.getResolvedAt() != null
                ? incident.getResolvedAt()
                : incident.getCancelledAt();
        long durationSeconds = 0;
        if (incident.getStartedAt() != null) {
            Instant end = endedAt == null ? Instant.now() : endedAt;
            durationSeconds = Math.max(0, java.time.Duration.between(incident.getStartedAt(), end).getSeconds());
        }
        int acknowledged = 0;
        int completed = 0;
        int outstanding = 0;
        int cancelled = 0;
        for (AssistanceRequestResponse request : requests) {
            if (request.acknowledgedAt() != null) {
                acknowledged++;
            }
            if (request.status() == com.salamaaccess.backend.enums.AssistanceStatus.ASSISTANCE_CONFIRMED) {
                completed++;
            }
            if (request.status() == com.salamaaccess.backend.enums.AssistanceStatus.PENDING
                    || request.status() == com.salamaaccess.backend.enums.AssistanceStatus.ACKNOWLEDGED
                    || request.status() == com.salamaaccess.backend.enums.AssistanceStatus.ASSISTANCE_IN_PROGRESS) {
                outstanding++;
            }
            if (request.status() == com.salamaaccess.backend.enums.AssistanceStatus.CANCELLED) {
                cancelled++;
            }
        }
        return new EmergencyIncidentSummaryResponse(
                incident.getId(),
                incident.getTitle(),
                incident.getStatus(),
                incident.getIncidentType(),
                incident.getSeverity(),
                incident.getBuilding().getId(),
                incident.getBuilding().getName(),
                Refs.id(incident.getFloor()),
                incident.getFloor() == null ? null : incident.getFloor().getLabel(),
                incident.getStartedAt(),
                endedAt,
                durationSeconds,
                occupants.size(),
                requests.size(),
                requests.size(),
                acknowledged,
                completed,
                outstanding,
                cancelled,
                occupants,
                requests
        );
    }
}
