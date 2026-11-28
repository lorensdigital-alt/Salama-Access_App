package com.salamaaccess.backend.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.salamaaccess.backend.entity.EmergencyIncident;
import com.salamaaccess.backend.entity.GuidanceDecisionAudit;
import com.salamaaccess.backend.entity.GuidanceSession;
import com.salamaaccess.backend.entity.User;
import com.salamaaccess.backend.repository.GuidanceDecisionAuditRepository;
import com.salamaaccess.backend.service.evacuation.EvacuationDecisionEngine;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/** Append-only audit writer. Audit rows are never updated or deleted by application code. */
@Service
public class GuidanceAuditService {

    private final GuidanceDecisionAuditRepository repository;
    private final ObjectMapper objectMapper;

    public GuidanceAuditService(GuidanceDecisionAuditRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public GuidanceDecisionAudit record(GuidanceSession session,
                                        EmergencyIncident incident,
                                        User user,
                                        EvacuationDecisionEngine.Decision decision,
                                        EvacuationDecisionEngine.Input input,
                                        String routeHash,
                                        String triggeredBy) {
        GuidanceDecisionAudit audit = new GuidanceDecisionAudit();
        audit.setSession(session);
        audit.setIncident(incident);
        audit.setUser(user);
        audit.setOutcome(decision.outcome());
        audit.setRuleId(decision.ruleId());
        audit.setDecisionReason(decision.reason());
        audit.setInputSnapshotJson(snapshot(input, decision));
        audit.setRouteSha256(routeHash);
        audit.setPlanSha256(session.getPlanSha256());
        audit.setProcedureSha256(session.getProcedureSha256());
        audit.setTriggeredBy(triggeredBy);
        audit.setDecidedAt(Instant.now());
        return repository.save(audit);
    }

    private String snapshot(EvacuationDecisionEngine.Input input, EvacuationDecisionEngine.Decision decision) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("incidentType", input.incidentType());
        snapshot.put("severity", input.severity());
        snapshot.put("activationSource", input.activationSource());
        snapshot.put("buildingId", input.buildingId());
        snapshot.put("floorId", input.floorId());
        snapshot.put("approvedPlanAvailable", input.approvedPlanAvailable());
        snapshot.put("occupantRequirements", input.occupantRequirements());
        snapshot.put("designatedAssistant", input.designatedAssistant());
        snapshot.put("locationProvenance", input.locationProvenance());
        snapshot.put("resolvedStartNodeId", input.resolvedStartNodeId());
        snapshot.put("activeHazards", input.activeHazards());
        snapshot.put("procedureSha256", input.approvedProcedure() == null
                ? null : input.approvedProcedure().contentSha256());
        snapshot.put("eligibleRoutes", input.eligibleRoutes());
        snapshot.put("outcome", decision.outcome());
        snapshot.put("ruleId", decision.ruleId());
        snapshot.put("warnings", decision.warnings());
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException ex) {
            return snapshot.toString();
        }
    }
}
