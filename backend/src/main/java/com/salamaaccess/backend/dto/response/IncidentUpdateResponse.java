package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.IncidentUpdate;
import com.salamaaccess.backend.enums.UpdateType;

import java.time.Instant;

public record IncidentUpdateResponse(
        Long id,
        Long incidentId,
        Long authorId,
        UpdateType updateType,
        String message,
        Instant createdAt
) {
    public static IncidentUpdateResponse from(IncidentUpdate update) {
        return new IncidentUpdateResponse(
                update.getId(),
                Refs.id(update.getIncident()),
                Refs.id(update.getAuthor()),
                update.getUpdateType(),
                update.getMessage(),
                update.getCreatedAt()
        );
    }
}
