package com.salamaaccess.backend.entity;

import com.salamaaccess.backend.enums.HazardStatus;
import com.salamaaccess.backend.enums.HazardType;
import com.salamaaccess.backend.enums.SensorSource;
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

/**
 * The only operational mechanism for marking a mapped node or edge
 * unavailable. Active hazards override stored hazard status during routing.
 */
@Entity
@Table(name = "hazard_events", indexes = {
        @Index(name = "idx_hazard_incident_status", columnList = "incident_id, status"),
        @Index(name = "idx_hazard_floor_status", columnList = "floor_id, status"),
        @Index(name = "idx_hazard_edge", columnList = "edge_id"),
        @Index(name = "idx_hazard_node", columnList = "node_id")
})
public class HazardEvent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    private EmergencyIncident incident;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "floor_id")
    private Floor floor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "node_id")
    private NavigationNode node;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edge_id")
    private NavigationEdge edge;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by_id")
    private User reportedBy;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "hazard_type", nullable = false, length = 24)
    private HazardType hazardType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private HazardStatus status = HazardStatus.KNOWN_HAZARD;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private SensorSource source = SensorSource.SIMULATED_SENSOR;

    @Column(nullable = false)
    private boolean simulated = true;

    @Size(max = 1000)
    @Column(length = 1000)
    private String description;

    @Column(name = "reported_at", nullable = false)
    private Instant reportedAt;

    @Column(name = "cleared_at")
    private Instant clearedAt;

    public EmergencyIncident getIncident() {
        return incident;
    }

    public void setIncident(EmergencyIncident incident) {
        this.incident = incident;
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

    public NavigationEdge getEdge() {
        return edge;
    }

    public void setEdge(NavigationEdge edge) {
        this.edge = edge;
    }

    public User getReportedBy() {
        return reportedBy;
    }

    public void setReportedBy(User reportedBy) {
        this.reportedBy = reportedBy;
    }

    public HazardType getHazardType() {
        return hazardType;
    }

    public void setHazardType(HazardType hazardType) {
        this.hazardType = hazardType;
    }

    public HazardStatus getStatus() {
        return status;
    }

    public void setStatus(HazardStatus status) {
        this.status = status;
    }

    public SensorSource getSource() {
        return source;
    }

    public void setSource(SensorSource source) {
        this.source = source;
    }

    public boolean isSimulated() {
        return simulated;
    }

    public void setSimulated(boolean simulated) {
        this.simulated = simulated;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Instant getReportedAt() {
        return reportedAt;
    }

    public void setReportedAt(Instant reportedAt) {
        this.reportedAt = reportedAt;
    }

    public Instant getClearedAt() {
        return clearedAt;
    }

    public void setClearedAt(Instant clearedAt) {
        this.clearedAt = clearedAt;
    }
}
