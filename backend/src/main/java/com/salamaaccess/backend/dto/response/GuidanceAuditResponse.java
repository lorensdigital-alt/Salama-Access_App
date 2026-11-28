package com.salamaaccess.backend.dto.response;

import com.salamaaccess.backend.entity.GuidanceDecisionAudit;
import com.salamaaccess.backend.enums.GuidanceOutcome;

import java.time.Instant;

public record GuidanceAuditResponse(
        Long id,
        Long sessionId,
        Long incidentId,
        Long userId,
        GuidanceOutcome outcome,
        String ruleId,
        String decisionReason,
        String inputSnapshotJson,
        String routeSha256,
        String planSha256,
        String procedureSha256,
        String triggeredBy,
        Instant decidedAt
) {
    public static GuidanceAuditResponse from(GuidanceDecisionAudit audit) {
        return new GuidanceAuditResponse(
                audit.getId(),
                Refs.id(audit.getSession()),
                Refs.id(audit.getIncident()),
                Refs.id(audit.getUser()),
                audit.getOutcome(),
                audit.getRuleId(),
                audit.getDecisionReason(),
                audit.getInputSnapshotJson(),
                audit.getRouteSha256(),
                audit.getPlanSha256(),
                audit.getProcedureSha256(),
                audit.getTriggeredBy(),
                audit.getDecidedAt()
        );
    }
}
