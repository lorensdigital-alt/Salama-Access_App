package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.ApprovalStatus;
import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.NavigationNodeType;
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
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

@Entity
@Table(name = "navigation_nodes", indexes = {
        @Index(name = "idx_nav_node_plan", columnList = "floor_plan_id"),
        @Index(name = "idx_nav_node_type", columnList = "node_type"),
        @Index(name = "idx_nav_node_hazard", columnList = "hazard_status")
})
public class NavigationNode extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "floor_plan_id", nullable = false)
    private FloorPlan floorPlan;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "evacuation_point_id")
    private EvacuationPoint evacuationPoint;

    @NotBlank
    @Size(max = 150)
    @Column(nullable = false, length = 150)
    private String label;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "node_type", nullable = false, length = 32)
    private NavigationNodeType nodeType;

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("1.0")
    @Column(name = "relative_x", nullable = false)
    private Double relativeX;

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("1.0")
    @Column(name = "relative_y", nullable = false)
    private Double relativeY;

    @Column(nullable = false)
    private boolean traversable = true;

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

    public EvacuationPoint getEvacuationPoint() {
        return evacuationPoint;
    }

    public void setEvacuationPoint(EvacuationPoint evacuationPoint) {
        this.evacuationPoint = evacuationPoint;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public NavigationNodeType getNodeType() {
        return nodeType;
    }

    public void setNodeType(NavigationNodeType nodeType) {
        this.nodeType = nodeType;
    }

    public Double getRelativeX() {
        return relativeX;
    }

    public void setRelativeX(Double relativeX) {
        this.relativeX = relativeX;
    }

    public Double getRelativeY() {
        return relativeY;
    }

    public void setRelativeY(Double relativeY) {
        this.relativeY = relativeY;
    }

    public boolean isTraversable() {
        return traversable;
    }

    public void setTraversable(boolean traversable) {
        this.traversable = traversable;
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
