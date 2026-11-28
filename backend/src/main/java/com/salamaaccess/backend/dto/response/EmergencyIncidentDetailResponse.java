package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.EmergencyIncident;

import java.util.Comparator;
import java.util.List;

public record EmergencyIncidentDetailResponse(
        EmergencyIncidentResponse incident,
        List<IncidentUpdateResponse> updates
) {
    public static EmergencyIncidentDetailResponse from(EmergencyIncident incident) {
        List<IncidentUpdateResponse> updates = incident.getUpdates().stream()
                .sorted(Comparator.comparing(update -> update.getCreatedAt() == null
                        ? java.time.Instant.EPOCH
                        : update.getCreatedAt()))
                .map(IncidentUpdateResponse::from)
                .toList();
        return new EmergencyIncidentDetailResponse(EmergencyIncidentResponse.from(incident), updates);
    }
}
