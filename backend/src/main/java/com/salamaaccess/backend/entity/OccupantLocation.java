package com.salamaaccess.backend.entity;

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
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Explicitly-labelled occupant location report in normalized plan coordinates. */
@Entity
@Table(name = "occupant_locations", indexes = {
        @Index(name = "idx_location_occupant_current", columnList = "occupant_id, is_current"),
        @Index(name = "idx_location_floor_current", columnList = "floor_id, is_current"),
        @Index(name = "idx_location_provenance", columnList = "provenance")
})
public class OccupantLocation extends BaseEntity {

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "occupant_id", nullable = false)
    private BuildingOccupant occupant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_id")
    private Floor floor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "node_id")
    private NavigationNode node;

    @DecimalMin("0.0")
    @DecimalMax("1.0")
    @Column(name = "relative_x")
    private Double relativeX;

    @DecimalMin("0.0")
    @DecimalMax("1.0")
    @Column(name = "relative_y")
    private Double relativeY;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private LocationProvenance provenance;

    @Size(max = 500)
    @Column(name = "source_detail", length = 500)
    private String sourceDetail;

    @Column(name = "is_current", nullable = false)
    private boolean current;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by_id")
    private User reportedBy;

    @Column(name = "captured_at", nullable = false)
    private Instant capturedAt;

    public BuildingOccupant getOccupant() {
        return occupant;
    }

    public void setOccupant(BuildingOccupant occupant) {
        this.occupant = occupant;
    }

    public Floor getFloor() {
        return floor;
    }

    public void setFloor(Floor floor) {
        this.floor = floor;
    }

    public NavigationNode getNode() {
        return node;
    }

    public void setNode(NavigationNode node) {
        this.node = node;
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

    public LocationProvenance getProvenance() {
        return provenance;
    }

    public void setProvenance(LocationProvenance provenance) {
        this.provenance = provenance;
    }

    public String getSourceDetail() {
        return sourceDetail;
    }

    public void setSourceDetail(String sourceDetail) {
        this.sourceDetail = sourceDetail;
    }

    public boolean isCurrent() {
        return current;
    }

    public void setCurrent(boolean current) {
        this.current = current;
    }

    public User getReportedBy() {
        return reportedBy;
    }

    public void setReportedBy(User reportedBy) {
        this.reportedBy = reportedBy;
    }

    public Instant getCapturedAt() {
        return capturedAt;
    }

    public void setCapturedAt(Instant capturedAt) {
        this.capturedAt = capturedAt;
    }
}
