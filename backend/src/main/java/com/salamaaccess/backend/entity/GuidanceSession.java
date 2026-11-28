package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.GuidanceOutcome;
import com.salamaaccess.backend.enums.GuidanceSessionStatus;
import com.salamaaccess.backend.enums.LocationProvenance;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** One deterministic guidance decision per incident and occupant. */
@Entity
@Table(name = "guidance_sessions",
        uniqueConstraints = @UniqueConstraint(name = "uk_guidance_incident_user",
                columnNames = {"incident_id", "user_id"}),
        indexes = {
                @Index(name = "idx_guidance_incident", columnList = "incident_id"),
                @Index(name = "idx_guidance_user", columnList = "user_id"),
                @Index(name = "idx_guidance_status", columnList = "status"),
                @Index(name = "idx_guidance_floor", columnList = "floor_id")
        })
public class GuidanceSession extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private EmergencyIncident incident;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_id")
    private Floor floor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_plan_id")
    private FloorPlan floorPlan;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "start_node_id")
    private NavigationNode startNode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "target_node_id")
    private NavigationNode targetNode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "active_route_id")
    private GuidanceRoute activeRoute;

    @Column(name = "assistance_request_id")
    private Long assistanceRequestId;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private GuidanceOutcome outcome;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private GuidanceSessionStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "location_provenance", length = 24)
    private LocationProvenance locationProvenance;

    @Size(max = 4000)
    @Column(name = "decision_reason", length = 4000)
    private String decisionReason;

    @Size(max = 64)
    @Column(name = "rule_id", length = 64)
    private String ruleId;

    @Size(max = 64)
    @Column(name = "plan_sha256", length = 64)
    private String planSha256;

    @Size(max = 64)
    @Column(name = "procedure_sha256", length = 64)
    private String procedureSha256;

    @Size(max = 4000)
    @Column(length = 4000)
    private String warnings;

    @Column(name = "last_calculated_at")
    private Instant lastCalculatedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Version
    @Column(nullable = false)
    private long version;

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

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public FloorPlan getFloorPlan() {
        return floorPlan;
    }

    public void setFloorPlan(FloorPlan floorPlan) {
        this.floorPlan = floorPlan;
    }

    public NavigationNode getStartNode() {
        return startNode;
    }

    public void setStartNode(NavigationNode startNode) {
        this.startNode = startNode;
    }

    public NavigationNode getTargetNode() {
        return targetNode;
    }

    public void setTargetNode(NavigationNode targetNode) {
        this.targetNode = targetNode;
    }

    public GuidanceRoute getActiveRoute() {
        return activeRoute;
    }

    public void setActiveRoute(GuidanceRoute activeRoute) {
        this.activeRoute = activeRoute;
    }

    public Long getAssistanceRequestId() {
        return assistanceRequestId;
    }

    public void setAssistanceRequestId(Long assistanceRequestId) {
        this.assistanceRequestId = assistanceRequestId;
    }

    public GuidanceOutcome getOutcome() {
        return outcome;
    }

    public void setOutcome(GuidanceOutcome outcome) {
        this.outcome = outcome;
    }

    public GuidanceSessionStatus getStatus() {
        return status;
    }

    public void setStatus(GuidanceSessionStatus status) {
        this.status = status;
    }

    public LocationProvenance getLocationProvenance() {
        return locationProvenance;
    }

    public void setLocationProvenance(LocationProvenance locationProvenance) {
        this.locationProvenance = locationProvenance;
    }

    public String getDecisionReason() {
        return decisionReason;
    }

    public void setDecisionReason(String decisionReason) {
        this.decisionReason = decisionReason;
    }

    public String getRuleId() {
        return ruleId;
    }

    public void setRuleId(String ruleId) {
        this.ruleId = ruleId;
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

    public String getWarnings() {
        return warnings;
    }

    public void setWarnings(String warnings) {
        this.warnings = warnings;
    }

    public Instant getLastCalculatedAt() {
        return lastCalculatedAt;
    }

    public void setLastCalculatedAt(Instant lastCalculatedAt) {
        this.lastCalculatedAt = lastCalculatedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public void setCancelledAt(Instant cancelledAt) {
        this.cancelledAt = cancelledAt;
    }

    public long getVersion() {
        return version;
    }
}
