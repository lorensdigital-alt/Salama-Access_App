package com.safepath.backend.dto.response;

import com.safepath.backend.entity.IncidentUpdate;
import com.safepath.backend.enums.UpdateType;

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
