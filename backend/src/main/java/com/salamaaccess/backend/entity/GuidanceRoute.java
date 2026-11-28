package com.salamaaccess.backend.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.OneToMany;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Supersedable version of a calculated route with its persisted step text. */
@Entity
@Table(name = "guidance_routes",
        uniqueConstraints = @UniqueConstraint(name = "uk_guidance_route_version",
                columnNames = {"session_id", "route_version"}),
        indexes = @Index(name = "idx_guidance_route_session", columnList = "session_id"))
public class GuidanceRoute extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id", nullable = false)
    private GuidanceSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_plan_id")
    private FloorPlan floorPlan;

    @Column(name = "route_version", nullable = false)
    private int routeVersion;

    @Size(max = 24)
    @Column(nullable = false, length = 24)
    private String status = "ACTIVE";

    @Column(name = "total_distance_meters")
    private Double totalDistanceMeters;

    @Size(max = 200)
    @Column(name = "destination_label", length = 200)
    private String destinationLabel;

    @Size(max = 64)
    @Column(name = "route_sha256", length = 64)
    private String routeSha256;

    @Size(max = 4000)
    @Column(length = 4000)
    private String warnings;

    @Column(name = "calculated_at")
    private Instant calculatedAt;

    @OneToMany(mappedBy = "route", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<GuidanceStep> steps = new ArrayList<>();

    public GuidanceSession getSession() {
        return session;
    }

    public void setSession(GuidanceSession session) {
        this.session = session;
    }

    public FloorPlan getFloorPlan() {
        return floorPlan;
    }

    public void setFloorPlan(FloorPlan floorPlan) {
        this.floorPlan = floorPlan;
    }

    public int getRouteVersion() {
        return routeVersion;
    }

    public void setRouteVersion(int routeVersion) {
        this.routeVersion = routeVersion;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Double getTotalDistanceMeters() {
        return totalDistanceMeters;
    }

    public void setTotalDistanceMeters(Double totalDistanceMeters) {
        this.totalDistanceMeters = totalDistanceMeters;
    }

    public String getDestinationLabel() {
        return destinationLabel;
    }

    public void setDestinationLabel(String destinationLabel) {
        this.destinationLabel = destinationLabel;
    }

    public String getRouteSha256() {
        return routeSha256;
    }

    public void setRouteSha256(String routeSha256) {
        this.routeSha256 = routeSha256;
    }

    public String getWarnings() {
        return warnings;
    }

    public void setWarnings(String warnings) {
        this.warnings = warnings;
    }

    public Instant getCalculatedAt() {
        return calculatedAt;
    }

    public void setCalculatedAt(Instant calculatedAt) {
        this.calculatedAt = calculatedAt;
    }

    public List<GuidanceStep> getSteps() {
        return steps;
    }

    public void addStep(GuidanceStep step) {
        steps.add(step);
        step.setRoute(this);
    }
}
