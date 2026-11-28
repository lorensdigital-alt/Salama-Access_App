package com.salamaaccess.backend.websocket;

import java.time.Instant;
import java.util.UUID;

/**
 * Public notification payload. Services publish this after a transaction has
 * persisted the underlying incident or assistance change.
 */
public record RealtimeEvent(
        String eventId,
        RealtimeEventType eventType,
        Long incidentId,
        Long buildingId,
        Long requestId,
        String requestStatus,
        String floorLabel,
        String message,
        Instant occurredAt,
        Long targetUserId
) {
    public static RealtimeEvent of(RealtimeEventType type,
                                   Long incidentId,
                                   Long buildingId,
                                   Long requestId,
                                   String requestStatus,
                                   String floorLabel,
                                   String message) {
        return new RealtimeEvent(
                UUID.randomUUID().toString(),
                type,
                incidentId,
                buildingId,
                requestId,
                requestStatus,
                floorLabel,
                message,
                Instant.now(),
                null
        );
    }

    public static RealtimeEvent forUser(RealtimeEventType type,
                                        Long incidentId,
                                        Long buildingId,
                                        Long requestId,
                                        String requestStatus,
                                        String floorLabel,
                                        String message,
                                        Long targetUserId) {
        return new RealtimeEvent(
                UUID.randomUUID().toString(),
                type,
                incidentId,
                buildingId,
                requestId,
                requestStatus,
                floorLabel,
                message,
                Instant.now(),
                targetUserId
        );
    }
}
