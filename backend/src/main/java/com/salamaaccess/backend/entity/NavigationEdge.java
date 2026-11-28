package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.ConnectionType;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.VerificationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

@Entity
@Table(name = "navigation_edges", indexes = {
        @Index(name = "idx_nav_edge_plan", columnList = "floor_plan_id"),
        @Index(name = "idx_nav_edge_from", columnList = "from_node_id"),
        @Index(name = "idx_nav_edge_to", columnList = "to_node_id"),
        @Index(name = "idx_nav_edge_hazard", columnList = "hazard_status")
})
public class NavigationEdge extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "floor_plan_id", nullable = false)
    private FloorPlan floorPlan;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "from_node_id", nullable = false)
    private NavigationNode fromNode;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "to_node_id", nullable = false)
    private NavigationNode toNode;

    @NotNull
    @DecimalMin(value = "0.01", inclusive = true)
    @Column(name = "distance_meters", nullable = false)
    private Double distanceMeters;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "connection_type", nullable = false, length = 32)
    private ConnectionType connectionType;

    @Column(nullable = false)
    private boolean bidirectional = true;

    @Column(name = "wheelchair_accessible", nullable = false)
    private boolean wheelchairAccessible;

    @Column(name = "step_free", nullable = false)
    private boolean stepFree;

    @Column(name = "requires_assistance", nullable = false)
    private boolean requiresAssistance;

    @Column(name = "ordinary_lift", nullable = false)
    private boolean ordinaryLift;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 24)
    private VerificationStatus verificationStatus = VerificationStatus.UNVERIFIED;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", nullable = false, length = 24)
    private ApprovalStatus approvalStatus = ApprovalStatus.PENDING;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "hazard_status", nullable = false, length = 24)
    private HazardStatus hazardStatus = HazardStatus.CLEAR;

    @Size(max = 1000)
    @Column(length = 1000)
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verified_by_id")
    private User verifiedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_id")
    private User approvedBy;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "approved_at")
    private Instant approvedAt;

    public FloorPlan getFloorPlan() {
        return floorPlan;
    }

    public void setFloorPlan(FloorPlan floorPlan) {
        this.floorPlan = floorPlan;
    }

    public NavigationNode getFromNode() {
        return fromNode;
    }

    public void setFromNode(NavigationNode fromNode) {
        this.fromNode = fromNode;
    }

    public NavigationNode getToNode() {
        return toNode;
    }

    public void setToNode(NavigationNode toNode) {
        this.toNode = toNode;
    }

    public Double getDistanceMeters() {
        return distanceMeters;
    }

    public void setDistanceMeters(Double distanceMeters) {
        this.distanceMeters = distanceMeters;
    }

    public ConnectionType getConnectionType() {
        return connectionType;
    }

    public void setConnectionType(ConnectionType connectionType) {
        this.connectionType = connectionType;
    }

    public boolean isBidirectional() {
        return bidirectional;
    }

    public void setBidirectional(boolean bidirectional) {
        this.bidirectional = bidirectional;
    }

    public boolean isWheelchairAccessible() {
        return wheelchairAccessible;
    }

    public void setWheelchairAccessible(boolean wheelchairAccessible) {
        this.wheelchairAccessible = wheelchairAccessible;
    }

    public boolean isStepFree() {
        return stepFree;
    }

    public void setStepFree(boolean stepFree) {
        this.stepFree = stepFree;
    }

    public boolean isRequiresAssistance() {
        return requiresAssistance;
    }

    public void setRequiresAssistance(boolean requiresAssistance) {
        this.requiresAssistance = requiresAssistance;
    }

    public boolean isOrdinaryLift() {
        return ordinaryLift;
    }

    public void setOrdinaryLift(boolean ordinaryLift) {
        this.ordinaryLift = ordinaryLift;
    }

    public VerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(VerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public ApprovalStatus getApprovalStatus() {
        return approvalStatus;
    }

    public void setApprovalStatus(ApprovalStatus approvalStatus) {
        this.approvalStatus = approvalStatus;
    }

    public HazardStatus getHazardStatus() {
        return hazardStatus;
    }

    public void setHazardStatus(HazardStatus hazardStatus) {
        this.hazardStatus = hazardStatus;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public User getVerifiedBy() {
        return verifiedBy;
    }

    public void setVerifiedBy(User verifiedBy) {
        this.verifiedBy = verifiedBy;
    }

    public User getApprovedBy() {
        return approvedBy;
    }

    public void setApprovedBy(User approvedBy) {
        this.approvedBy = approvedBy;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(Instant verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public Instant getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(Instant approvedAt) {
        this.approvedAt = approvedAt;
    }
}
