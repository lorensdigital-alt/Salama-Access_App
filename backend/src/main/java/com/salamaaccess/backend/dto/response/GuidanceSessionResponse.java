package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.GuidanceSession;
import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.GuidanceSessionStatus;
import com.salamaaccess.backend.enums.LocationProvenance;

import java.time.Instant;

public record GuidanceSessionResponse(
        Long id,
        Long incidentId,
        Long userId,
        Long floorId,
        Long floorPlanId,
        Long startNodeId,
        Long targetNodeId,
        Long activeRouteId,
        Long assistanceRequestId,
        GuidanceOutcome outcome,
        GuidanceSessionStatus status,
        LocationProvenance locationProvenance,
        String decisionReason,
        String ruleId,
        String planSha256,
        String procedureSha256,
        String warnings,
        Instant lastCalculatedAt,
        Instant completedAt,
        Instant cancelledAt,
        long version,
        GuidanceRouteResponse activeRoute,
        String safetyNotice
) {
    public static final String SAFETY_NOTICE =
            "SalamaAccess is decision support only and supplements, never replaces, official building "
                    + "evacuation procedures and qualified emergency personnel.";

    public static GuidanceSessionResponse from(GuidanceSession session) {
        return new GuidanceSessionResponse(
                session.getId(),
                Refs.id(session.getIncident()),
                Refs.id(session.getUser()),
                Refs.id(session.getFloor()),
                Refs.id(session.getFloorPlan()),
                Refs.id(session.getStartNode()),
                Refs.id(session.getTargetNode()),
                Refs.id(session.getActiveRoute()),
                session.getAssistanceRequestId(),
                session.getOutcome(),
                session.getStatus(),
                session.getLocationProvenance(),
                session.getDecisionReason(),
                session.getRuleId(),
                session.getPlanSha256(),
                session.getProcedureSha256(),
                session.getWarnings(),
                session.getLastCalculatedAt(),
                session.getCompletedAt(),
                session.getCancelledAt(),
                session.getVersion(),
                session.getActiveRoute() == null ? null : GuidanceRouteResponse.from(session.getActiveRoute()),
                SAFETY_NOTICE
        );
    }
}
