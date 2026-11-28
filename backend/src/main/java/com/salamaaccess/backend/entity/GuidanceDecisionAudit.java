package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.GuidanceOutcome;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Append-only decision record. Application code never updates or deletes rows. */
@Entity
@Table(name = "guidance_decision_audits", indexes = {
        @Index(name = "idx_guidance_audit_session", columnList = "session_id, decided_at"),
        @Index(name = "idx_guidance_audit_incident", columnList = "incident_id")
})
public class GuidanceDecisionAudit extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private GuidanceSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    private EmergencyIncident incident;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private GuidanceOutcome outcome;

    @Size(max = 64)
    @Column(name = "rule_id", length = 64)
    private String ruleId;

    @Size(max = 4000)
    @Column(name = "decision_reason", length = 4000)
    private String decisionReason;

    @Size(max = 8000)
    @Column(name = "input_snapshot_json", length = 8000)
    private String inputSnapshotJson;

    @Size(max = 64)
    @Column(name = "route_sha256", length = 64)
    private String routeSha256;

    @Size(max = 64)
    @Column(name = "plan_sha256", length = 64)
    private String planSha256;

    @Size(max = 64)
    @Column(name = "procedure_sha256", length = 64)
    private String procedureSha256;

    @Size(max = 100)
    @Column(name = "triggered_by", length = 100)
    private String triggeredBy;

    @Column(name = "decided_at", nullable = false)
    private Instant decidedAt;

    public GuidanceSession getSession() {
        return session;
    }

    public void setSession(GuidanceSession session) {
        this.session = session;
    }

    public EmergencyIncident getIncident() {
        return incident;
    }

    public void setIncident(EmergencyIncident incident) {
        this.incident = incident;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public GuidanceOutcome getOutcome() {
        return outcome;
    }

    public void setOutcome(GuidanceOutcome outcome) {
        this.outcome = outcome;
    }

    public String getRuleId() {
        return ruleId;
    }

    public void setRuleId(String ruleId) {
        this.ruleId = ruleId;
    }

    public String getDecisionReason() {
        return decisionReason;
    }

    public void setDecisionReason(String decisionReason) {
        this.decisionReason = decisionReason;
    }

    public String getInputSnapshotJson() {
        return inputSnapshotJson;
    }

    public void setInputSnapshotJson(String inputSnapshotJson) {
        this.inputSnapshotJson = inputSnapshotJson;
    }

    public String getRouteSha256() {
        return routeSha256;
    }

    public void setRouteSha256(String routeSha256) {
        this.routeSha256 = routeSha256;
    }

    public String getPlanSha256() {
        return planSha256;
    }

    public void setPlanSha256(String planSha256) {
        this.planSha256 = planSha256;
    }

    public String getProcedureSha256() {
        return procedureSha256;
    }

    public void setProcedureSha256(String procedureSha256) {
        this.procedureSha256 = procedureSha256;
    }

    public String getTriggeredBy() {
        return triggeredBy;
    }

    public void setTriggeredBy(String triggeredBy) {
        this.triggeredBy = triggeredBy;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public void setDecidedAt(Instant decidedAt) {
        this.decidedAt = decidedAt;
    }
}
